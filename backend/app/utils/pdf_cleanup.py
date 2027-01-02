"""Tidy text extracted from PDFs so passages read, and search, like the page."""
import re
from collections import defaultdict
from dataclasses import dataclass

# Headers and footers are only looked for this close to the page edge.
MARGIN = 0.1
# A line must recur on this share of pages, and at least this many of them.
MIN_REPEAT_SHARE = 0.4
MIN_REPEAT_PAGES = 3
# How far, as a share of page height, a repeated line may move between pages.
POSITION_STEP = 0.01


@dataclass
class Line:
    text: str
    # Vertical centre: 0 at the bottom of the page, 1 at the top.
    position: float


# --- Repeated headers, footers and page numbers ---------------------------

_NUMBER = re.compile(r"\d+")
# What may surround the number in a line that is nothing but a page number.
_PAGE_NUMBER_WORDS = re.compile(r"[\s\-–—|/.,:()\[\]#]|\b(?:page|pg|p|of)\b", re.IGNORECASE)


def drop_repeated_margins(pages: list[list[list[Line]]]) -> list[list[list[Line]]]:
    """
    Remove running headers, footers and page numbers.

    Takes and returns pages of blocks of lines. The first copy of a header or
    footer is kept, because it can be the only mention of, say, a company name.
    """
    pages_with_text = sum(1 for page in pages if page)
    needed = max(MIN_REPEAT_PAGES, pages_with_text * MIN_REPEAT_SHARE)

    # Each way a line could repeat, mapped to where it was seen.
    groups: dict[tuple, list[tuple[int, Line]]] = defaultdict(list)
    for index, page in enumerate(pages):
        for block in page:
            for line in block:
                for key in _repeat_keys(line, index):
                    groups[key].append((index, line))

    dropped: set[int] = set()
    for key, found in groups.items():
        # Text can sit either side of a position step, so count both.
        neighbour = groups.get((*key[:-1], key[-1] + 1), [])
        together = found + neighbour
        if len({index for index, _ in together}) < needed:
            continue
        first_page = min(index for index, _ in together)
        is_page_number = key[0] == "page number"
        dropped.update(
            id(line) for index, line in together if is_page_number or index != first_page
        )

    return [
        [kept for block in page if (kept := [line for line in block if id(line) not in dropped])]
        for page in pages
    ]


def _repeat_keys(line: Line, page_index: int) -> list[tuple]:
    in_footer = line.position < MARGIN
    if not in_footer and line.position <= 1 - MARGIN:
        return []
    text = " ".join(line.text.split())
    if not text:
        return []

    step = int(line.position / POSITION_STEP)
    numbers = list(_NUMBER.finditer(text))
    if not numbers:
        return [("text", text, step)]

    only_numbers = not _PAGE_NUMBER_WORDS.sub("", _NUMBER.sub("", text))
    keys: list[tuple] = []
    if not only_numbers:
        keys.append(("text", text, step))
    # A page number rises in step with the pages, which a year or a figure
    # doesn't. With other words beside it, trust only the footer: a heading such
    # as "Question 12" can rise by one a page too.
    if only_numbers or in_footer:
        for number in numbers:
            if len(number.group()) > 6:
                continue
            around = (text[: number.start()], text[number.end() :])
            offset = int(number.group()) - page_index
            kind = "page number" if only_numbers else "numbered text"
            keys.append((kind, around, offset, step))
    return keys


# --- Characters -----------------------------------------------------------

_CHARACTERS = str.maketrans(
    {
        # Joined letters. Full Unicode normalisation would also turn x² into x2.
        "\ufb00": "ff",
        "\ufb01": "fi",
        "\ufb02": "fl",
        "\ufb03": "ffi",
        "\ufb04": "ffl",
        "\ufb05": "st",
        "\ufb06": "st",
        # Arrows that Word inserts for --> and <--.
        "\uf0e0": "→",
        "\uf0df": "←",
        # Invisible. The zero-width joiners are left alone: Hindi, Persian and
        # other scripts need them.
        "\u200b": None,
        "\u2060": None,
        "\ufeff": None,
        # Control characters. Postgres refuses to store a NUL at all.
        **{chr(code): None for code in range(32) if chr(code) not in "\t\n"},
        # Unusual spaces.
        **{chr(code): " " for code in (0xA0, *range(0x2000, 0x200B), 0x202F, 0x205F, 0x3000)},
    }
)

# Symbol fonts extract as private-use characters that no normal font can show.
_CHECKBOXES = {"\uf0a8": "☐", "\uf06f": "☐", "\uf0fe": "☑", "\uf0fd": "☒"}
_CHECKBOX = re.compile(r"^([ \t]*)([\uf0a8\uf06f\uf0fe\uf0fd])(?=\s|$)", re.MULTILINE)
# The usual Word and PowerPoint bullets, or any other symbol standing alone at
# the start of a line.
_BULLET = re.compile(
    r"^([ \t]*)(?:[\uf0b7\uf0a7\uf0d8\uf0fc\uf076]|[\uf020-\uf0ff](?=\s|$))", re.MULTILINE
)


def clean_characters(text: str) -> str:
    text = text.translate(_CHARACTERS)
    text = _CHECKBOX.sub(lambda match: match[1] + _CHECKBOXES[match[2]], text)
    text = _BULLET.sub(r"\1•", text)
    text = re.sub(r"(?<=\S)[ \t]{2,}", " ", text)
    return re.sub(r"[ \t]+$", "", text, flags=re.MULTILINE)


# --- Words hyphenated across lines ----------------------------------------

_SOFT_HYPHEN_BREAK = re.compile(r"\u00ad[ \t]*\n[ \t]*")
_LINE_BREAK_HYPHEN = re.compile(
    r"(?<![\w\-])([^\W\d_]{2,})[-\u2010][ \t]*\n[ \t]*([^\W\d_]{2,})(?![\w\-])"
)
_WORD = re.compile(r"[^\W\d_]+(?:-[^\W\d_]+)*")


def join_hyphenated_words(pages: list[str]) -> list[str]:
    """
    Rejoin words split over two lines: "infor-" / "mation" to "information".

    A real hyphen can fall at the end of a line too ("auto-" / "committed"), so
    the rest of the document decides which it is.
    """
    pages = [_SOFT_HYPHEN_BREAK.sub("", page).replace("\u00ad", "") for page in pages]
    vocabulary: set[str] = set()
    for page in pages:
        vocabulary.update(word.lower() for word in _WORD.findall(_LINE_BREAK_HYPHEN.sub(" ", page)))

    def join(match: re.Match) -> str:
        first, second = match.groups()
        if not second.islower():
            return match[0]
        joined, hyphenated = first + second, f"{first}-{second}"
        if joined.lower() in vocabulary:
            return joined
        if hyphenated.lower() in vocabulary:
            return hyphenated
        # Two words in their own right are more likely a compound.
        if first.lower() in vocabulary and second in vocabulary:
            return hyphenated
        return joined

    return [_LINE_BREAK_HYPHEN.sub(join, page) for page in pages]
