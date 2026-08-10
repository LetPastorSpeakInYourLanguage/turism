from django import template

from core.i18n_content import localized, ui

register = template.Library()


@register.simple_tag
def loc(obj, base, lang):
    return localized(obj, base, lang)


@register.simple_tag
def t(key, lang):
    """Chrome/UI string lookup, e.g. {% t "nav.explore" CONTENT_LANG %}"""
    return ui(key, lang)
