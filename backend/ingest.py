import re
import time
from common import db, embed

MAX_CHARS, OVERLAP = 2000, 200  # about 500 and 50 tokens


def flatten_tables(markdown):
    """Turn each table row into 'Column: value; ...' so a row keeps its headers."""
    out, header = [], None
    for line in markdown.splitlines():
        if not line.strip().startswith("|"):
            header = None
            out.append(line)
            continue
        cells = [c.strip().replace("**", "").replace("\\", "")
                 for c in line.strip().strip("|").split("|")]
        if all(re.fullmatch(r":?-+:?", c) for c in cells if c):
            continue
        if header is None:
            header = cells
            out.append("Table columns: " + ", ".join(header))
        else:
            out.append("; ".join(f"{h}: {c}" for h, c in zip(header, cells) if c))
    return "\n".join(out)


def chunks(markdown):
    path, body = {}, []

    def flush():
        heading = " > ".join(path[k] for k in sorted(path))
        current = ""
        for para in re.split(r"\n\s*\n", "\n".join(body).strip()):
            if current and len(current) + len(para) > MAX_CHARS:
                yield f"{heading}\n{current}"
                current = current[-OVERLAP:]
            current = f"{current}\n\n{para}".strip()
        if current:
            yield f"{heading}\n{current}"

    for line in markdown.splitlines():
        m = re.match(r"(#{1,6})\s+(.*)", line)
        if m:
            yield from flush()
            level = len(m.group(1))
            path = {k: v for k, v in path.items() if k < level}
            path[level] = m.group(2).strip()
            body = []
        else:
            body.append(line)
    yield from flush()


with open("kb.md", encoding="utf-8") as f:
    parts = list(chunks(flatten_tables(f.read())))

print(f"{len(parts)} chunks")
rows = []
for i, part in enumerate(parts, 1):
    rows.append({"content": part, "embedding": embed(part)})
    print(f"embedded {i}/{len(parts)}")
    time.sleep(2.1)  # key limit: 30 requests a minute

db.table("kb_chunks").delete().gt("id", 0).execute()  # safe to re-run
db.table("kb_chunks").insert(rows).execute()
print("done")