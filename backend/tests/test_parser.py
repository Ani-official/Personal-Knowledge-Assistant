from app.utils.parser import parse_pdf_pages


def write_pdf(path, *contents: str) -> str:
    """A PDF with one page per content stream, using Helvetica as /F1."""
    page_ids = [4 + 2 * i for i in range(len(contents))]
    objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        f"<< /Type /Pages /Kids [{' '.join(f'{i} 0 R' for i in page_ids)}] /Count {len(contents)} >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    for page_id, content in zip(page_ids, contents):
        objects.append(
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents {page_id + 1} 0 R"
            " /Resources << /Font << /F1 3 0 R >> >> >>"
        )
        objects.append(f"<< /Length {len(content)} >>\nstream\n{content}\nendstream")
    data = "%PDF-1.4\n"
    offsets = []
    for number, body in enumerate(objects, start=1):
        offsets.append(len(data))
        data += f"{number} 0 obj\n{body}\nendobj\n"
    xref = len(data)
    data += f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n"
    data += "".join(f"{offset:010d} 00000 n \n" for offset in offsets)
    data += f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF"
    path.write_bytes(data.encode("latin-1"))
    return str(path)


def draw(text: str, x: float, y: float) -> str:
    return f"BT /F1 20 Tf {x} {y} Td ({text}) Tj ET\n"


def test_text_drawn_twice_is_extracted_once(tmp_path):
    lines = draw("All commands", 50, 700) + draw("will commit", 50, 678)
    assert parse_pdf_pages(write_pdf(tmp_path / "a.pdf", lines * 2)) == ["All commands\nwill commit"]


def test_slightly_shifted_copy_is_dropped(tmp_path):
    content = draw("Bold title", 50, 700) + draw("Bold title", 50.6, 700)
    assert parse_pdf_pages(write_pdf(tmp_path / "a.pdf", content)) == ["Bold title"]


def test_genuinely_repeated_text_is_kept(tmp_path):
    content = draw("illill 1111", 50, 700) + draw("illill 1111", 50, 678)
    assert parse_pdf_pages(write_pdf(tmp_path / "a.pdf", content)) == ["illill 1111\nillill 1111"]


def test_running_header_and_page_numbers_are_removed(tmp_path):
    contents = [
        draw("Acme Ltd", 50, 770)
        + draw(f"Question {n}", 250, 770)
        + draw(f"Body {n}", 50, 400)
        + draw(f"Page {n} of 4", 250, 20)
        for n in range(1, 5)
    ]
    pages = parse_pdf_pages(write_pdf(tmp_path / "a.pdf", *contents))
    words = [page.split("\n\n") for page in pages]
    assert sorted(words[0]) == ["Acme Ltd", "Body 1", "Question 1"]
    assert sorted(words[1]) == ["Body 2", "Question 2"]
    assert sorted(words[3]) == ["Body 4", "Question 4"]


def test_hyphenated_word_is_rejoined_in_a_pdf(tmp_path):
    content = draw("useful infor-", 50, 700) + draw("mation here", 50, 678)
    assert parse_pdf_pages(write_pdf(tmp_path / "a.pdf", content)) == ["useful information here"]
