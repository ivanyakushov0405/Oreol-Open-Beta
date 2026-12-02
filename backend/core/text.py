MAX_NAME_LEN = 32
MAX_MESSAGE_LEN = 2000
# Zalgo text: hundreds of combining marks on one letter spill over the list. Keep at most two per character.
MAX_MARKS_PER_CHAR = 2


def clean_text(text: str) -> str:
    import unicodedata

    out = []
    marks = 0
    for ch in text:
        if unicodedata.category(ch) in ("Mn", "Me"):
            marks += 1
            if marks > MAX_MARKS_PER_CHAR:
                continue
        else:
            marks = 0
        out.append(ch)
    return "".join(out)


def to_iso(ts: str | None) -> str | None:
    # SQLite CURRENT_TIMESTAMP stores UTC as "YYYY-MM-DD HH:MM:SS".
    return ts.replace(" ", "T") + "Z" if ts else None
