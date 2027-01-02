from app.utils.parser import SYMBOL_BULLETS, parse_pdf_pages


def write_pdf(path, content: str) -> str:
    """A one-page PDF with the given content stream, using Helvetica as /F1."""
    objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 4 0 R"
        " /Resources << /Font << /F1 5 0 R >> >> >>",
        f"<< /Length {len(content)} >>\nstream\n{content}\nendstream",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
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


def test_symbol_font_bullets_become_readable():
    assert SYMBOL_BULLETS.sub(r"\1•", "\uf0d8 CREATE\n  \uf0a7 DROP\na \uf0d8 b") == (
        "• CREATE\n  • DROP\na \uf0d8 b"
    )
