"""
Renommage d'identifiants, en épargnant chaînes et commentaires.

Deux pièges que la version naïve ne voyait pas :

- une apostrophe de commentaire français (« n'est », « l'application ») était
  prise pour un délimiteur de chaîne et avalait le code suivant ;
- dans un fichier `.vue`, un attribut `:class="…"` **contient du code** bien
  qu'il ressemble à une chaîne.

D'où une passe unique, ordonnée de gauche à droite, où commentaires et chaînes
sont reconnus ensemble — le premier qui s'ouvre gagne.
"""
import json
import re
import sys
from pathlib import Path

# Commentaires et chaînes, dans une seule alternance : un `//` avant une
# apostrophe est un commentaire, une apostrophe avant un `//` ouvre une chaîne.
INERTE = re.compile(
    r"""
      //[^\n]*                 # commentaire de ligne
    | /\*[\s\S]*?\*/           # commentaire de bloc
    | '(?:\\.|[^'\\\n])*'      # chaîne simple (jamais multiligne)
    | "(?:\\.|[^"\\\n])*"      # chaîne double
    | `(?:\\.|[^`\\])*`        # gabarit
    """,
    re.VERBOSE,
)

# Dans un gabarit, les interpolations sont du code et doivent être traitées.
INTERPOLATION = re.compile(r"\$\{[^{}]*\}")

# Attributs Vue porteurs de code, et moustaches.
# Le **nom** d'un attribut lié est lui aussi un identifiant : `:contenu=` doit
# suivre le renommage de la propriété qu'il alimente.
# Trois familles d'attributs :
#   `:prop` et `@evenement` — le nom **et** la valeur sont des identifiants ;
#   `v-if`, `v-for`, `v-model` — seule la valeur en est une ;
#   le reste — du HTML, intouchable.
ATTR_LIE = re.compile(r"""([:@])([\w.-]+)(=)(["'])(.*?)\4""", re.DOTALL)
ATTR_DIRECTIVE = re.compile(r"""(\bv-[\w-]+(?::[\w.-]+)?)(=)(["'])(.*?)\3""", re.DOTALL)
MOUSTACHE = re.compile(r"\{\{(.*?)\}\}", re.DOTALL)


def _motif(table):
    return re.compile(r"\b(" + "|".join(map(re.escape, sorted(table, key=len, reverse=True))) + r")\b")


def _code(texte, motif, table):
    """Remplace dans un fragment entièrement constitué de code."""
    return motif.sub(lambda m: table[m.group(1)], texte)


def script(texte, motif, table):
    """Remplace dans du TypeScript : code oui, chaînes et commentaires non."""
    sortie, position = [], 0
    for inerte in INERTE.finditer(texte):
        sortie.append(_code(texte[position : inerte.start()], motif, table))
        brut = inerte.group(0)
        # Seul cas où l'on entre dans une région inerte : les interpolations
        # d'un gabarit, qui sont du code.
        if brut.startswith("`"):
            brut = INTERPOLATION.sub(lambda m: _code(m.group(0), motif, table), brut)
        sortie.append(brut)
        position = inerte.end()
    sortie.append(_code(texte[position:], motif, table))
    return "".join(sortie)


def gabarit_vue(texte, motif, table):
    """Dans un `<template>`, seuls les attributs liés et les moustaches sont du code."""
    def par_lie(m):
        prefixe, nom, egal, guillemet, valeur = m.groups()
        return (
            f"{prefixe}{_code(nom, motif, table)}{egal}"
            f"{guillemet}{script(valeur, motif, table)}{guillemet}"
        )

    def par_directive(m):
        nom, egal, guillemet, valeur = m.groups()
        return f"{nom}{egal}{guillemet}{script(valeur, motif, table)}{guillemet}"

    texte = ATTR_DIRECTIVE.sub(par_directive, texte)
    texte = ATTR_LIE.sub(par_lie, texte)
    return MOUSTACHE.sub(lambda m: "{{" + script(m.group(1), motif, table) + "}}", texte)


# `<script>` et `<style>` ne s'imbriquent jamais ; `<template>` si — d'où un
# découpage par soustraction plutôt que par appariement du bloc `template`.
NON_GABARIT = re.compile(r"<(script|style)\b[^>]*>[\s\S]*?</\1>")


def vue(texte, motif, table):
    sortie, position = [], 0
    for bloc in NON_GABARIT.finditer(texte):
        sortie.append(gabarit_vue(texte[position : bloc.start()], motif, table))
        brut = bloc.group(0)
        sortie.append(script(brut, motif, table) if brut.startswith("<script") else brut)
        position = bloc.end()
    sortie.append(gabarit_vue(texte[position:], motif, table))
    return "".join(sortie)


def appliquer(racine: Path, table: dict) -> int:
    motif = _motif(table)
    touches = 0
    for fichier in sorted(racine.rglob("*")):
        if not fichier.is_file() or fichier.suffix not in (".ts", ".vue"):
            continue
        avant = fichier.read_text()
        apres = vue(avant, motif, table) if fichier.suffix == ".vue" else script(avant, motif, table)
        if apres != avant:
            fichier.write_text(apres)
            touches += 1
    return touches


if __name__ == "__main__":
    table = json.loads(Path(sys.argv[2]).read_text())
    print(f"{appliquer(Path(sys.argv[1]), table)} fichiers réécrits")
