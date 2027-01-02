import pytest

from app.utils.pdf_cleanup import (
    Line,
    clean_characters,
    drop_repeated_margins,
    join_hyphenated_words,
)

TOP, MIDDLE, BOTTOM = 0.95, 0.5, 0.05


def texts(pages):
    return [[line.text for block in page for line in block] for page in pages]


def run(*pages):
    """Each page is a list of (text, position)."""
    return texts(drop_repeated_margins([[[Line(t, p)] for t, p in page] for page in pages]))


class TestRepeatedMargins:
    def test_first_copy_of_a_header_is_kept(self):
        pages = [[("Acme Ltd", TOP), (f"body {n}", MIDDLE)] for n in "abc"]
        assert run(*pages) == [["Acme Ltd", "body a"], ["body b"], ["body c"]]

    @pytest.mark.parametrize("template", ["{}", "Page {}", "- {} -", "Page {} of 30", "{} / 30"])
    def test_page_numbers_are_removed_from_every_page(self, template):
        pages = [[("body", MIDDLE), (template.format(n), BOTTOM)] for n in range(7, 11)]
        assert run(*pages) == [["body"]] * 4

    def test_footer_text_with_a_page_number(self):
        pages = [[(f"Annual Report 2024 | {n}", BOTTOM)] for n in range(1, 5)]
        assert run(*pages) == [["Annual Report 2024 | 1"], [], [], []]

    def test_numbered_headings_are_kept(self):
        pages = [[(f"Question {n}", TOP)] for n in range(1, 6)]
        assert run(*pages) == [[f"Question {n}"] for n in range(1, 6)]

    def test_repeats_in_the_body_are_kept(self):
        assert run(*[[("Syntax", MIDDLE)]] * 5) == [["Syntax"]] * 5

    def test_unrelated_numbers_in_the_margin_are_kept(self):
        pages = [[(total, BOTTOM)] for total in ("310", "95", "1200", "47")]
        assert run(*pages) == [["310"], ["95"], ["1200"], ["47"]]

    def test_short_documents_are_left_alone(self):
        assert run(*[[("Title", TOP)]] * 2) == [["Title"]] * 2

    def test_alternating_headers_that_shift_slightly(self):
        pages = [[("Book" if n % 2 else "Chapter", 0.9499 + 0.0002 * (n % 4 > 1))] for n in range(8)]
        assert sum(map(len, run(*pages))) == 2


@pytest.mark.parametrize(
    "raw, clean",
    [
        ("\uf0d8 CREATE\n  \uf0a7DROP", "• CREATE\n  •DROP"),
        ("\uf0fe done\n\uf0a8 to do", "☑ done\n☐ to do"),
        ("a \uf0e0 b", "a → b"),
        ("\ufb01le o\ufb03ce", "file office"),
        ("x² and ½", "x² and ½"),
        ("zero\u200bwidth nul\x00", "zerowidth nul"),
        ("a\u00a0b  c \nd", "a b c\nd"),
        ("    indented", "    indented"),
        ("क्\u200dष", "क्\u200dष"),
    ],
)
def test_clean_characters(raw, clean):
    assert clean_characters(raw) == clean


@pytest.mark.parametrize(
    "raw, joined",
    [
        ("infor-\nmation", "information"),
        ("infor- \n mation", "information"),
        ("soft\u00ad\nware and hy\u00adphen", "software and hyphen"),
        ("auto-\ncommitted. It is auto-committed", "auto-committed. It is auto-committed"),
        ("a well known well-\nknown", "a well known well-known"),
        ("data-\nbase, data base database", "database, data base database"),
        ("Jean-\nPaul", "Jean-\nPaul"),
        ("state-of-\nthe-art", "state-of-\nthe-art"),
        ("pages 10-\n12", "pages 10-\n12"),
        ("end -\nstart", "end -\nstart"),
    ],
)
def test_join_hyphenated_words(raw, joined):
    assert join_hyphenated_words([raw]) == [joined]
