"""
Phonetic folding for Afaan Oromoo / English name variants.

The same place is spelled half a dozen ways across the survey documents,
and a tourist searching for it will use whichever one they saw first:
"Chukala", "Cuqqaalaa" and "Zuqualla" are all Tulluu Cuqqaalaa. Trigram
similarity alone doesn't bridge those -- `ch`/`c`/`q`/`z` are different
characters, and the doubled vowels of Oromo orthography push the trigram
score below any useful threshold.

`fold()` collapses the sound-alike spellings onto one key: digraphs first
(`ph->f`, `ch->c`, `sh->s`, `dh->d`, `th->t`), then the single letters that
carry the same sound in Oromo Latin script (`x->t`, `q->k`, `z->k`, `c->k`),
then repeated-letter runs. `Site.search_key` stores the folded form of every
name a site is known by, so matching is a plain index lookup.

Ethiopic (U+1200-U+137F) passes through untouched -- Amharic names are
already unambiguous in their own script and need no folding.
"""

import re
import unicodedata

# Order matters: digraphs must resolve before the single-letter rules,
# or `ch` would become `kh` via c->k before it ever matched.
_DIGRAPHS = (("ph", "f"), ("ch", "c"), ("sh", "s"), ("dh", "d"), ("th", "t"))
_SINGLES = (("x", "t"), ("q", "k"), ("z", "k"), ("c", "k"))

_DROP = re.compile(r"[^a-z0-9ሀ-፿ ]")
_RUNS = re.compile(r"(.)\1+")


def fold(text: str) -> str:
    """Reduce a name to its phonetic key. Safe on None and on empty strings."""
    s = unicodedata.normalize("NFD", str(text or "").lower())
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")

    for a, b in _DIGRAPHS:
        s = s.replace(a, b)
    for a, b in _SINGLES:
        s = s.replace(a, b)

    s = _DROP.sub("", s)
    s = _RUNS.sub(r"\1", s)
    return " ".join(s.split())


def fold_all(*values) -> str:
    """
    Fold several names into one space-separated key, de-duplicated and
    order-stable. This is what `Site.search_key` holds: every spelling the
    site is known by, reduced and joined, so one `icontains` covers them all.

    Accepts strings and lists of strings (for `alt_names`), skipping blanks.
    """
    parts: list[str] = []
    for value in values:
        items = value if isinstance(value, (list, tuple)) else [value]
        for item in items:
            key = fold(item)
            if key and key not in parts:
                parts.append(key)
    return " ".join(parts)
