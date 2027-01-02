import logging
from collections import defaultdict
from html.parser import HTMLParser
from typing import Iterator

from pdfminer.converter import PDFPageAggregator
from pdfminer.layout import LAParams, LTChar, LTPage, LTTextBox
from pdfminer.pdfinterp import PDFPageInterpreter, PDFResourceManager
from pdfminer.pdfpage import PDFPage

from app.utils.pdf_cleanup import (
    Line,
    clean_characters,
    drop_repeated_margins,
    join_hyphenated_words,
)

logger = logging.getLogger(__name__)

# Non-paginated formats are split into fixed-size sections so the reader can
# page through them the same way it pages through a PDF. Kept generous so a
# section is a meaningful unit of reading, not a scroll of fragments.
SECTION_SIZE = 2500

def _drop_overprinted_chars(page: LTPage) -> None:
    """
    Remove characters drawn again on top of themselves.

    Some exporters draw text twice, for a bold or shadow effect or by mistake.
    It looks normal on the page but would be extracted twice. Real double
    letters are at least a letter's width apart, well beyond the tolerance.
    """
    kept: list = []
    # Positions already used, grouped by character and 1pt grid cell.
    seen: dict[tuple[str, int, int], list[tuple[float, float]]] = defaultdict(list)
    for item in page:
        if isinstance(item, LTChar):
            char, x, y = item.get_text(), item.x0, item.y0
            tolerance = min(1.0, item.size * 0.1)
            column, row = int(x // 1), int(y // 1)
            if any(
                abs(x - other_x) <= tolerance and abs(y - other_y) <= tolerance
                for i in (column - 1, column, column + 1)
                for j in (row - 1, row, row + 1)
                for other_x, other_y in seen.get((char, i, j), ())
            ):
                continue
            seen[char, column, row].append((x, y))
        kept.append(item)
    page._objs = kept


class _PageAggregator(PDFPageAggregator):
    def end_page(self, page: PDFPage) -> None:
        # Before layout analysis, which would interleave the two copies.
        _drop_overprinted_chars(self.cur_item)
        super().end_page(page)


def _extract_pages(file_path: str) -> Iterator[LTPage]:
    """pdfminer's extract_pages, without overprinted characters."""
    resources = PDFResourceManager()
    device = _PageAggregator(resources, laparams=LAParams())
    interpreter = PDFPageInterpreter(resources, device)
    with open(file_path, "rb") as file:
        for page in PDFPage.get_pages(file):
            interpreter.process_page(page)
            yield device.get_result()


def _page_blocks(page: LTPage) -> list[list[Line]]:
    """The page's text blocks, each a list of its non-blank lines."""
    blocks = []
    for box in page:
        if isinstance(box, LTTextBox):
            lines = [
                Line(
                    text=line.get_text().rstrip("\n"),
                    position=((line.y0 + line.y1) / 2 - page.y0) / (page.height or 1),
                )
                for line in box
                if line.get_text().strip()
            ]
            if lines:
                blocks.append(lines)
    return blocks


def parse_pdf_pages(file_path: str) -> list[str]:
    """
    Extract the PDF one page at a time, preserving page boundaries so chunks
    can be attributed to a page and the reader can show the page they came from.
    """
    try:
        layouts = [_page_blocks(page) for page in _extract_pages(file_path)]
        # Separate text blocks by a blank line, as pdfminer's own extract_text
        # does — without it every block runs together and the reader pane
        # becomes a wall of text.
        pages = [
            clean_characters(
                "\n\n".join("\n".join(line.text for line in block) for block in blocks)
            )
            for blocks in drop_repeated_margins(layouts)
        ]
        pages = join_hyphenated_words(pages)

        if not any(page.strip() for page in pages):
            logger.warning(
                f"pdfminer returned no text for {file_path} — may be a scanned/image PDF"
            )
        return pages
    except Exception as e:
        logger.exception(f"PDF parsing failed for {file_path}: {e}")
        raise


def paginate_text(text: str, section_size: int = SECTION_SIZE) -> list[str]:
    """
    Split flat text into reader-sized sections, breaking on a paragraph or line
    boundary near the limit so a section rarely starts mid-sentence.
    """
    if not text.strip():
        return []

    sections: list[str] = []
    start = 0
    while start < len(text):
        end = min(start + section_size, len(text))
        if end < len(text):
            window_start = start + int(section_size * 0.6)
            boundary = text.rfind("\n\n", window_start, end)
            if boundary == -1:
                boundary = text.rfind("\n", window_start, end)
            if boundary != -1:
                end = boundary
        sections.append(text[start:end])
        start = end
    return sections


def parse_markdown(file_bytes: bytes) -> str:
    return file_bytes.decode("utf-8", errors="ignore")


def parse_text(file_bytes: bytes) -> str:
    for encoding in ("utf-8", "latin-1", "cp1252"):
        try:
            return file_bytes.decode(encoding)
        except UnicodeDecodeError:
            continue
    return file_bytes.decode("utf-8", errors="ignore")


class _HTMLTextExtractor(HTMLParser):
    SKIP_TAGS = {"script", "style", "head", "meta", "link"}

    def __init__(self):
        super().__init__()
        self._parts: list[str] = []
        self._skip = False
        self._skip_depth = 0

    def handle_starttag(self, tag, _attrs):
        if tag in self.SKIP_TAGS:
            self._skip = True
            self._skip_depth += 1

    def handle_endtag(self, tag):
        if tag in self.SKIP_TAGS and self._skip_depth > 0:
            self._skip_depth -= 1
            if self._skip_depth == 0:
                self._skip = False

    def handle_data(self, data):
        if not self._skip:
            stripped = data.strip()
            if stripped:
                self._parts.append(stripped)

    def get_text(self) -> str:
        return "\n".join(self._parts)


def parse_html(file_bytes: bytes) -> str:
    raw = file_bytes.decode("utf-8", errors="ignore")
    extractor = _HTMLTextExtractor()
    extractor.feed(raw)
    return extractor.get_text()
