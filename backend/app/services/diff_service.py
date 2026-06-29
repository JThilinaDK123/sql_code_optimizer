"""GitHub-style line diff for SQL version comparison."""
import difflib

from app.schemas import DiffLine, DiffResponse


def make_diff(left: str, right: str) -> DiffResponse:
    left_lines = left.splitlines()
    right_lines = right.splitlines()

    matcher = difflib.SequenceMatcher(a=left_lines, b=right_lines)
    lines: list[DiffLine] = []
    added = removed = 0
    l_no = r_no = 0

    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            for k in range(i1, i2):
                l_no += 1
                r_no += 1
                lines.append(
                    DiffLine(type="context", left_no=l_no, right_no=r_no, text=left_lines[k])
                )
        elif tag == "delete":
            for k in range(i1, i2):
                l_no += 1
                removed += 1
                lines.append(DiffLine(type="remove", left_no=l_no, text=left_lines[k]))
        elif tag == "insert":
            for k in range(j1, j2):
                r_no += 1
                added += 1
                lines.append(DiffLine(type="add", right_no=r_no, text=right_lines[k]))
        elif tag == "replace":
            for k in range(i1, i2):
                l_no += 1
                removed += 1
                lines.append(DiffLine(type="remove", left_no=l_no, text=left_lines[k]))
            for k in range(j1, j2):
                r_no += 1
                added += 1
                lines.append(DiffLine(type="add", right_no=r_no, text=right_lines[k]))

    return DiffResponse(lines=lines, added=added, removed=removed)
