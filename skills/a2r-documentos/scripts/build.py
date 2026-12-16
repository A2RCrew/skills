#!/usr/bin/env python3
"""Genera un documento de A2R (Word y, si se pide, PDF) a partir de un Markdown,
rellenando las plantillas corporativas de assets/ (con portada o sin portada).

Uso:
  python3 build.py documento.md --out salida.docx [--pdf] [--plantilla portada|sin-portada]
         [--titulo T] [--subtitulo S] [--resumen R] [--autor A] [--fecha F] [--cliente C]

Los metadatos también pueden ir en un bloque de cabecera al principio del Markdown:
  ---
  plantilla: portada
  titulo: Informe de uso
  subtitulo: Primer trimestre de 2027
  resumen: Dos o tres frases para la portada.
  autor: Equipo de producto
  fecha: 16 de diciembre de 2026
  cliente: Editorial DEMO
  ---
Lo que se pase por línea de comandos manda sobre la cabecera.

Solo usa la biblioteca estándar de Python. El PDF y los números de página del índice
salen de LibreOffice (soffice) y pdftotext (poppler).
"""
import argparse
import datetime
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata
import zipfile
from xml.sax.saxutils import escape

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, '..', 'assets')
TEMPLATES = {
    'portada': os.path.join(ASSETS, 'plantilla-con-portada.docx'),
    'sin-portada': os.path.join(ASSETS, 'plantilla-sin-portada.docx'),
}
MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
         'septiembre', 'octubre', 'noviembre', 'diciembre']

# --- Formato de las plantillas (copiado de los estilos de los Google Docs) ---------------
PJS = '<w:rFonts w:ascii="Plus Jakarta Sans" w:cs="Plus Jakarta Sans" w:eastAsia="Plus Jakarta Sans" w:hAnsi="Plus Jakarta Sans"/>'
PJS_SEMI = '<w:rFonts w:ascii="Plus Jakarta Sans SemiBold" w:cs="Plus Jakarta Sans SemiBold" w:eastAsia="Plus Jakarta Sans SemiBold" w:hAnsi="Plus Jakarta Sans SemiBold"/>'
FACULTY = '<w:rFonts w:ascii="Faculty Glyphic" w:cs="Faculty Glyphic" w:eastAsia="Faculty Glyphic" w:hAnsi="Faculty Glyphic"/>'
MONO = '<w:rFonts w:ascii="Courier New" w:cs="Courier New" w:eastAsia="Courier New" w:hAnsi="Courier New"/>'
BLUE = '2764f4'
BODY_SZ = '<w:sz w:val="20"/><w:szCs w:val="20"/>'
CELL_BORDERS = ('<w:tcBorders>' + ''.join(
    f'<w:{s} w:color="fbfcfd" w:space="0" w:sz="6" w:val="single"/>' for s in ('top', 'left', 'bottom', 'right'))
    + '</w:tcBorders>')
CELL_MAR = ('<w:tcMar>' + ''.join(
    f'<w:{s} w:w="113" w:type="dxa"/>' for s in ('top', 'left', 'bottom', 'right')) + '</w:tcMar>')
TABLE_W = 9205


# --- Utilidades de XML -------------------------------------------------------------------
def body_items(xml):
    """Divide el <w:body> en sus elementos de primer nivel (p, tbl, sectPr)."""
    start = xml.index('<w:body>') + len('<w:body>')
    end = xml.index('</w:body>')
    body = xml[start:end]
    out, pos = [], 0
    while pos < len(body):
        m = re.match(r'<w:(p|tbl|sectPr)\b', body[pos:])
        if not m:
            nxt = body.find('<w:', pos + 1)
            if nxt < 0:
                break
            pos = nxt
            continue
        tag, depth = m.group(1), 0
        for mm in re.finditer(r'<(/?)w:%s\b[^>]*?(/?)>' % tag, body[pos:]):
            if mm.group(1):
                depth -= 1
            elif not mm.group(2):
                depth += 1
            if depth == 0:
                j = pos + mm.end()
                break
        out.append(body[pos:j])
        pos = j
    return xml[:start], out, xml[end:]


def text_of(x):
    return ''.join(re.findall(r'<w:t[^>]*>([^<]*)</w:t>', x))


def set_texts(x, *values):
    """Sustituye en orden el contenido de los <w:t> de un párrafo."""
    vals = iter(values)

    def rep(m):
        try:
            return m.group(1) + escape(next(vals)) + '</w:t>'
        except StopIteration:
            return m.group(0)
    return re.sub(r'(<w:t[^>]*>)[^<]*</w:t>', rep, x)


def strip_rsid(x):
    return re.sub(r' w:rsid\w*="[^"]*"', '', x)


RPR_ORDER = ['rStyle', 'rFonts', 'b', 'bCs', 'i', 'iCs', 'caps', 'smallCaps', 'strike', 'dstrike', 'outline',
             'shadow', 'emboss', 'imprint', 'noProof', 'snapToGrid', 'vanish', 'webHidden', 'color', 'spacing', 'w',
             'kern', 'position', 'sz', 'szCs', 'highlight', 'u', 'effect', 'bdr', 'shd', 'fitText', 'vertAlign',
             'rtl', 'cs', 'em', 'lang', 'eastAsianLayout', 'specVanish', 'oMath']
PPR_ORDER = ['pStyle', 'keepNext', 'keepLines', 'pageBreakBefore', 'framePr', 'widowControl', 'numPr',
             'suppressLineNumbers', 'pBdr', 'shd', 'tabs', 'suppressAutoHyphens', 'kinsoku', 'wordWrap',
             'overflowPunct', 'topLinePunct', 'autoSpaceDE', 'autoSpaceDN', 'bidi', 'adjustRightInd', 'snapToGrid',
             'spacing', 'ind', 'contextualSpacing', 'mirrorIndents', 'suppressOverlap', 'jc', 'textDirection',
             'textAlignment', 'textboxTightWrap', 'outlineLvl', 'divId', 'cnfStyle', 'rPr', 'sectPr', 'pPrChange']


def children(x):
    """Elementos hijos de primer nivel de un fragmento XML."""
    out, pos = [], 0
    while pos < len(x):
        m = re.match(r'<w:(\w+)\b[^>]*?(/?)>', x[pos:])
        if not m:
            pos += 1
            continue
        if m.group(2):
            out.append((m.group(1), m.group(0)))
            pos += m.end()
            continue
        depth = 0
        for mm in re.finditer(r'<(/?)w:%s\b[^>]*?(/?)>' % m.group(1), x[pos:]):
            if mm.group(1):
                depth -= 1
            elif not mm.group(2):
                depth += 1
            if depth == 0:
                out.append((m.group(1), x[pos:pos + mm.end()]))
                pos += mm.end()
                break
    return out


def ordered(x):
    """Word rechaza el documento si las propiedades de párrafo y de texto no siguen el orden del
    esquema; LibreOffice no. Reordena los <w:pPr> y <w:rPr> generados."""
    def sort(inner, order):
        kids = children(inner)
        seen, out = set(), []
        for name, xml in sorted(kids, key=lambda k: order.index(k[0]) if k[0] in order else len(order)):
            if name in seen and name != 'tab':
                continue
            seen.add(name)
            out.append(xml)
        return ''.join(out)
    x = re.sub(r'<w:rPr>(.*?)</w:rPr>', lambda m: '<w:rPr>' + sort(m.group(1), RPR_ORDER) + '</w:rPr>', x)
    x = re.sub(r'<w:pPr>((?:(?!</w:pPr>).)*)</w:pPr>',
               lambda m: '<w:pPr>' + sort(m.group(1), PPR_ORDER) + '</w:pPr>', x, flags=re.S)
    return x


# --- Markdown -----------------------------------------------------------------------------
def read_front_matter(md):
    meta = {}
    m = re.match(r'\A---\s*\n(.*?)\n---\s*\n', md, re.S)
    if m:
        for line in m.group(1).splitlines():
            if ':' in line:
                k, v = line.split(':', 1)
                meta[k.strip().lower()] = v.strip().strip('"').strip("'")
        md = md[m.end():]
    return meta, md


def parse_blocks(md):
    """Convierte el Markdown en una lista de bloques sencillos."""
    lines = md.replace('\r\n', '\n').split('\n')
    blocks, i = [], 0
    while i < len(lines):
        line = lines[i]
        s = line.strip()
        if not s:
            i += 1
            continue
        if s.startswith('```'):
            code = []
            i += 1
            while i < len(lines) and not lines[i].strip().startswith('```'):
                code.append(lines[i])
                i += 1
            blocks.append(('code', code))
            i += 1
            continue
        m = re.match(r'(#{1,6})\s+(.*)', s)
        if m:
            blocks.append(('h%d' % len(m.group(1)), m.group(2).strip().rstrip('#').strip()))
            i += 1
            continue
        if re.fullmatch(r'(-{3,}|\*{3,}|_{3,})', s):
            blocks.append(('pagebreak', None))
            i += 1
            continue
        if s.startswith('|') and i + 1 < len(lines) and re.match(r'\s*\|?\s*:?-{2,}', lines[i + 1]):
            rows = []
            while i < len(lines) and lines[i].strip().startswith('|'):
                if not re.fullmatch(r'\|?[\s:\-|]+\|?', lines[i].strip()):
                    rows.append([c.strip() for c in lines[i].strip().strip('|').split('|')])
                i += 1
            blocks.append(('table', rows))
            continue
        if s.startswith('>'):
            quote = []
            while i < len(lines) and lines[i].strip().startswith('>'):
                quote.append(lines[i].strip()[1:].strip())
                i += 1
            blocks.append(('quote', ' '.join(quote)))
            continue
        if re.match(r'\s*([-*+]|\d+[.)])\s+', line):
            items = []
            while i < len(lines) and lines[i].strip():
                lm = re.match(r'(\s*)([-*+]|\d+[.)])\s+(.*)', lines[i])
                if lm:
                    level = 1 if len(lm.group(1).replace('\t', '    ')) >= 2 else 0
                    items.append([level, lm.group(2)[0].isdigit(), lm.group(3)])
                elif items:
                    items[-1][2] += ' ' + lines[i].strip()
                i += 1
            blocks.append(('list', items))
            continue
        para = [s]
        i += 1
        while i < len(lines) and lines[i].strip() and not re.match(
                r'\s*(#{1,6}\s|```|>|\||([-*+]|\d+[.)])\s)', lines[i]):
            para.append(lines[i].strip())
            i += 1
        blocks.append(('p', ' '.join(para)))
    return blocks


class Doc:
    def __init__(self, rels):
        self.rels = rels
        self.next_rid = 1000
        self.bookmark = 900

    def link_rid(self, url):
        self.next_rid += 1
        rid = 'rIdA2R%d' % self.next_rid
        self.rels.append(
            f'<Relationship Id="{rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" '
            f'Target="{escape(url, {chr(34): "&quot;"})}" TargetMode="External"/>')
        return rid

    def runs(self, text, base_rpr=PJS + BODY_SZ, bold_rpr=None):
        """Texto con **negrita**, *cursiva*, `código` y [enlaces](url) -> runs de Word."""
        out = []
        token = re.compile(r'(\*\*(.+?)\*\*|__(.+?)__|\*(.+?)\*|_(.+?)_|`(.+?)`|\[(.+?)\]\((.+?)\))')
        pos = 0
        for m in token.finditer(text):
            if m.start() > pos:
                out.append(run(text[pos:m.start()], base_rpr))
            if m.group(2) or m.group(3):
                out.append(run(m.group(2) or m.group(3), bold_rpr or base_rpr + '<w:b/><w:bCs/>'))
            elif m.group(4) or m.group(5):
                out.append(run(m.group(4) or m.group(5), base_rpr + '<w:i/><w:iCs/>'))
            elif m.group(6):
                out.append(run(m.group(6), MONO + '<w:sz w:val="18"/><w:szCs w:val="18"/><w:shd w:fill="f3f3f3" w:val="clear"/>'))
            else:
                rid = self.link_rid(m.group(8))
                out.append(f'<w:hyperlink r:id="{rid}">' + run(
                    m.group(7), base_rpr + f'<w:color w:val="{BLUE}"/><w:u w:val="single"/>') + '</w:hyperlink>')
            pos = m.end()
        if pos < len(text):
            out.append(run(text[pos:], base_rpr))
        return ''.join(out)

    def new_bookmark(self):
        self.bookmark += 1
        return self.bookmark, '_a2r_%d' % self.bookmark


def run(text, rpr):
    return f'<w:r><w:rPr>{rpr}</w:rPr><w:t xml:space="preserve">{escape(text)}</w:t></w:r>'


def para(content, ppr=''):
    return f'<w:p><w:pPr>{ppr}<w:rPr>{PJS}{BODY_SZ}</w:rPr></w:pPr>{content}</w:p>'


def body_ppr(after=200):
    return f'<w:spacing w:before="0" w:after="{after}" w:line="300" w:lineRule="auto"/>'


def render_blocks(doc, blocks):
    """Devuelve (xml del contenido, lista de entradas del índice)."""
    out, toc, n = [], [], 0
    for kind, val in blocks:
        if kind in ('h1', 'h2'):
            n += 1
            m = re.match(r'(\d{1,2})[.)]?\s+(.*)', val)
            num, title = (m.group(1).zfill(2), m.group(2)) if m else ('%02d' % n, val)
            bid, bname = doc.new_bookmark()
            out.append(
                '<w:p><w:pPr><w:pStyle w:val="Heading2"/><w:keepNext/><w:spacing w:after="200" w:before="480" w:lineRule="auto"/>'
                f'<w:ind w:right="290"/><w:rPr>{PJS_SEMI}<w:b w:val="0"/><w:bCs w:val="0"/><w:sz w:val="32"/><w:szCs w:val="32"/></w:rPr></w:pPr>'
                f'<w:bookmarkStart w:colFirst="0" w:colLast="0" w:name="{bname}" w:id="{bid}"/><w:bookmarkEnd w:id="{bid}"/>'
                + run(num + ' ', FACULTY + '<w:b w:val="0"/><w:bCs w:val="0"/><w:color w:val="999999"/><w:sz w:val="32"/><w:szCs w:val="32"/>')
                + run(title, PJS_SEMI + '<w:b w:val="0"/><w:bCs w:val="0"/><w:sz w:val="32"/><w:szCs w:val="32"/>')
                + '</w:p>')
            toc.append((1, f'{num} {title}', bname))
        elif kind in ('h3', 'h4', 'h5', 'h6'):
            bid, bname = doc.new_bookmark()
            out.append(
                f'<w:p><w:pPr><w:pStyle w:val="Heading4"/><w:keepNext/><w:spacing w:after="160" w:before="280"/><w:rPr>{PJS}<w:spacing w:val="0"/></w:rPr></w:pPr>'
                f'<w:bookmarkStart w:colFirst="0" w:colLast="0" w:name="{bname}" w:id="{bid}"/><w:bookmarkEnd w:id="{bid}"/>'
                + run(re.sub(r'[*_`]', '', val), PJS + '<w:spacing w:val="0"/>') + '</w:p>')
            if kind == 'h3':
                toc.append((2, re.sub(r'[*_`]', '', val), bname))
        elif kind == 'p':
            out.append(para(doc.runs(val), body_ppr()))
        elif kind == 'quote':
            out.append(para(doc.runs(val, PJS + BODY_SZ + '<w:color w:val="434343"/>'),
                            f'<w:pBdr><w:left w:val="single" w:sz="18" w:space="12" w:color="{BLUE}"/></w:pBdr>'
                            '<w:ind w:left="240"/>' + body_ppr()))
        elif kind == 'list':
            counters = [0, 0]
            for k, (level, ordered, text) in enumerate(val):
                counters[level] += 1
                if level == 0:
                    counters[1] = 0
                mark = f'{counters[level]}.' if ordered else ('•' if level == 0 else '–')
                left = 360 + 360 * level
                last = k == len(val) - 1
                out.append(para(run(mark, PJS + BODY_SZ + (f'<w:color w:val="{BLUE}"/>' if not ordered else '')) +
                                '<w:r><w:tab/></w:r>' + doc.runs(text),
                                f'<w:tabs><w:tab w:val="left" w:pos="{left}"/></w:tabs><w:ind w:left="{left}" w:hanging="300"/>'
                                + body_ppr(200 if last else 80)))
        elif kind == 'code':
            for k, line in enumerate(val or ['']):
                out.append(para(run(line, MONO + '<w:sz w:val="18"/><w:szCs w:val="18"/>'),
                                '<w:shd w:fill="f3f3f3" w:val="clear"/><w:ind w:left="120" w:right="120"/>'
                                f'<w:spacing w:before="0" w:after="{200 if k == len(val) - 1 else 0}" w:line="260" w:lineRule="auto"/>'))
        elif kind == 'table':
            out.append(table(doc, val))
            out.append(para('', body_ppr(120)))
        elif kind == 'pagebreak':
            out.append('<w:p><w:r><w:br w:type="page"/></w:r></w:p>')
    return ''.join(out), toc


def table(doc, rows):
    cols = max(len(r) for r in rows)
    widths = [2045, 7160] if cols == 2 else [TABLE_W // cols] * cols
    grid = ''.join(f'<w:gridCol w:w="{w}"/>' for w in widths)
    out = [f'<w:tbl><w:tblPr><w:tblW w:w="{sum(widths)}" w:type="dxa"/><w:jc w:val="left"/><w:tblLayout w:type="fixed"/>'
           f'<w:tblLook w:val="0600"/></w:tblPr><w:tblGrid>{grid}</w:tblGrid>']
    for r, row in enumerate(rows):
        header = r == 0
        out.append('<w:tr><w:trPr><w:cantSplit w:val="1"/>' + ('<w:tblHeader/>' if header else '') + '</w:trPr>')
        for c in range(cols):
            text = row[c] if c < len(row) else ''
            semi = header or c == 0
            rpr = (PJS_SEMI if semi else PJS) + '<w:sz w:val="18"/><w:szCs w:val="18"/>'
            out.append(
                f'<w:tc><w:tcPr><w:tcW w:w="{widths[c]}" w:type="dxa"/>{CELL_BORDERS}'
                f'<w:shd w:fill="{"d9d9d9" if header else "f3f3f3"}" w:val="clear"/>{CELL_MAR}</w:tcPr>'
                f'<w:p><w:pPr><w:spacing w:before="0" w:after="{160 if header else 120}" w:line="276" w:lineRule="auto"/>'
                f'<w:rPr>{rpr}</w:rPr></w:pPr>{doc.runs(text, rpr, rpr)}</w:p></w:tc>')
        out.append('</w:tr>')
    out.append('</w:tbl>')
    return ''.join(out)


def toc_xml(entries, pages):
    """Índice con el formato de la plantilla, dentro de un campo TOC para que Word pueda actualizarlo."""
    out = []
    for k, (level, text, bname) in enumerate(entries):
        bold = level == 1
        rpr = PJS + ('<w:b w:val="1"/><w:bCs w:val="1"/>' if bold else '') + BODY_SZ
        begin = ('<w:r><w:fldChar w:fldCharType="begin"/><w:instrText xml:space="preserve"> TOC \\h \\u \\z \\t '
                 '&quot;Heading 2,1,Heading 4,2,&quot; </w:instrText><w:fldChar w:fldCharType="separate"/></w:r>') if k == 0 else ''
        end = '<w:r><w:fldChar w:fldCharType="end"/></w:r>' if k == len(entries) - 1 else ''
        page = str(pages.get(bname, ''))
        out.append(
            f'<w:p><w:pPr><w:widowControl w:val="0"/><w:tabs><w:tab w:val="right" w:leader="none" w:pos="9600"/></w:tabs>'
            f'<w:spacing w:before="60" w:line="240" w:lineRule="auto"/>' + ('' if bold else '<w:ind w:left="720" w:firstLine="0"/>')
            + f'<w:rPr>{rpr}</w:rPr></w:pPr>{begin}<w:hyperlink w:anchor="{bname}"><w:r><w:rPr>{rpr}</w:rPr>'
            f'<w:t xml:space="preserve">{escape(text)}</w:t><w:tab/><w:t xml:space="preserve">{page}</w:t></w:r></w:hyperlink>{end}</w:p>')
    return ''.join(out)


# --- Plantilla ----------------------------------------------------------------------------
def wrap_lines(text, per_line):
    """Líneas aproximadas que ocupa un texto con un número dado de caracteres por línea."""
    if not text:
        return 0
    lines, current = 1, 0
    for word in text.split():
        if current and current + 1 + len(word) > per_line:
            lines += 1
            current = len(word)
        else:
            current += (1 if current else 0) + len(word)
    return lines


def fix_backgrounds(xml):
    """El fondo azul de portada y contraportada (la forma de más de 8 000 000 EMU de ancho)
    no llega al borde derecho en la plantilla: lo pega a la página."""
    def fix(m):
        a = m.group(0)
        cx = re.search(r'<wp:extent cx="(\d+)"', a)
        if not cx or int(cx.group(1)) < 8000000:
            return a
        a = re.sub(r'<wp:positionH relativeFrom="\w+"><wp:posOffset>-?\d+</wp:posOffset></wp:positionH>',
                   '<wp:positionH relativeFrom="page"><wp:posOffset>-19050</wp:posOffset></wp:positionH>', a)
        a = re.sub(r'<wp:positionV relativeFrom="\w+"><wp:posOffset>-?\d+</wp:posOffset></wp:positionV>',
                   '<wp:positionV relativeFrom="page"><wp:posOffset>-19050</wp:posOffset></wp:positionV>', a)
        a = re.sub(r'(<wp:extent|<a:ext) cx="\d+" cy="\d+"', r'\1 cx="7600000" cy="10730000"', a)
        return a
    xml = re.sub(r'<wp:anchor\b.*?</wp:anchor>', fix, xml, flags=re.S)

    # La cabecera de portada arrastra dos marcos colocados a ~10 000 000 EMU, fuera de la página,
    # que dejan una franja blanca abajo: se quitan
    def drop_offpage(m):
        v = re.search(r'<wp:positionV relativeFrom="\w+"><wp:posOffset>(-?\d+)</wp:posOffset>', m.group(0))
        return '' if v and int(v.group(1)) > 9000000 else m.group(0)
    return re.sub(r'<w:drawing>(?:(?!</w:drawing>).)*</w:drawing>', drop_offpage, xml, flags=re.S)


def fill_header(xml, fecha, cliente):
    xml = re.sub(r'(<w:t[^>]*>)\d{1,2}\s+de\s+\w+\s+de\s+\d{4}(</w:t>)', lambda m: m.group(1) + escape(fecha) + m.group(2), xml)
    if cliente:
        xml = xml.replace('>XXXXXX<', '>' + escape(cliente) + '<')
    else:
        xml = re.sub(r'(<w:t[^>]*>)(Cliente|XXXXXX)(</w:t>)', r'\1\3', xml)
    return xml


def build_docx(template, out_path, meta, blocks, pages):
    portada = template == 'portada'
    with zipfile.ZipFile(TEMPLATES[template]) as z:
        files = {n: z.read(n) for n in z.namelist()}
    doc_xml = files['word/document.xml'].decode('utf8')
    rels_xml = files['word/_rels/document.xml.rels'].decode('utf8')
    head, items, tail = body_items(doc_xml)
    items = [strip_rsid(x) for x in items]

    new_rels = []
    doc = Doc(new_rels)
    content, toc = render_blocks(doc, blocks)
    content = ordered(content)

    title = meta.get('titulo', 'Documento')
    subtitle = meta.get('subtitulo', '')
    if portada:
        idx = {i: x for i, x in enumerate(items)}
        cover = items[:16]
        cover[1] = set_texts(cover[1], title)
        cover[2] = set_texts(cover[2], subtitle)
        if meta.get('resumen'):
            cover[4] = set_texts(cover[4], meta['resumen'])
        else:
            cover[3] = cover[4] = ''
        cover[15] = set_texts(cover[15], meta.get('autor', 'A2R'), meta['fecha_portada'])
        # La plantilla reserva el hueco justo para un título de dos líneas: si es más largo,
        # se quitan párrafos vacíos (y, si hace falta, se baja el cuerpo) para que quepa en una página
        title_sz, per_line, empties_per_line = 128, 16, 6
        if wrap_lines(title, per_line) > 3:
            title_sz, per_line, empties_per_line = 96, 21, 5
            cover[1] = cover[1].replace('<w:sz w:val="128"/><w:szCs w:val="128"/>', '<w:sz w:val="96"/><w:szCs w:val="96"/>')
        extra = (max(0, wrap_lines(title, per_line) - 2) * empties_per_line
                 + max(0, wrap_lines(subtitle, 60) - 1) * 2
                 + max(0, wrap_lines(meta.get('resumen', ''), 45) - 3))
        for i in range(5, 5 + min(10, extra)):
            cover[i] = ''
        if extra > 10:
            cover[15] = cover[15].replace('<w:br w:type="textWrapping"/>', '', min(5, extra - 10))
        index = idx[16] + idx[17] + (ordered(toc_xml(toc, pages)) if toc else '') + idx[21]
        title_p = set_texts(idx[22], title)
        sub_p = set_texts(idx[23], subtitle) if subtitle else ''
        body = ''.join(cover) + index + title_p + sub_p + content + ''.join(items[42:])
    else:
        title_p = set_texts(items[0], title)
        sub_p = set_texts(items[1], subtitle) if subtitle else ''
        body = title_p + sub_p + content + items[-1]

    files['word/document.xml'] = (head + body + tail).encode('utf8')
    files['word/_rels/document.xml.rels'] = rels_xml.replace(
        '</Relationships>', ''.join(new_rels) + '</Relationships>').encode('utf8')
    for name in files:
        if re.match(r'word/header\d+\.xml', name):
            files[name] = fill_header(fix_backgrounds(files[name].decode('utf8')),
                                      meta['fecha'], meta.get('cliente', '')).encode('utf8')
    core = files.get('docProps/core.xml')
    if core:
        core = re.sub(r'<dc:title>.*?</dc:title>', '', core.decode('utf8'))
        files['docProps/core.xml'] = core.replace('</cp:coreProperties>', f'<dc:title>{escape(title)}</dc:title></cp:coreProperties>').encode('utf8')

    with zipfile.ZipFile(out_path, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml', files.pop('[Content_Types].xml'))
        for name, data in files.items():
            z.writestr(name, data)
    return toc


# --- PDF y números de página -------------------------------------------------------------
def to_pdf(docx, outdir):
    soffice = shutil.which('soffice') or '/Applications/LibreOffice.app/Contents/MacOS/soffice'
    if not os.path.exists(soffice):
        sys.exit('Falta LibreOffice (soffice) para generar el PDF.')
    profile = tempfile.mkdtemp(prefix='a2r-lo-')
    subprocess.run([soffice, f'-env:UserInstallation=file://{profile}', '--headless', '--convert-to', 'pdf',
                    '--outdir', outdir, docx], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    shutil.rmtree(profile, ignore_errors=True)
    return os.path.join(outdir, os.path.splitext(os.path.basename(docx))[0] + '.pdf')


def norm(s):
    s = unicodedata.normalize('NFKD', s)
    return re.sub(r'[^a-z0-9]', '', ''.join(c for c in s if not unicodedata.combining(c)).lower())


def find_pages(pdf, toc, first_page):
    if not shutil.which('pdftotext'):
        return {}
    text = subprocess.run(['pdftotext', '-layout', pdf, '-'], capture_output=True, text=True).stdout
    pages = [norm(p) for p in text.split('\f')]
    found, start = {}, first_page - 1
    for level, title, bname in toc:
        key = norm(title)[:40]
        for p in range(start, len(pages)):
            if key and key in pages[p]:
                found[bname] = p + 1
                start = p
                break
    return found


def main():
    ap = argparse.ArgumentParser(description='Documento con la plantilla corporativa de A2R')
    ap.add_argument('markdown')
    ap.add_argument('--out', required=True, help='Ruta del .docx de salida')
    ap.add_argument('--pdf', action='store_true', help='Genera también el PDF junto al .docx')
    ap.add_argument('--plantilla', choices=['portada', 'sin-portada'])
    for k in ('titulo', 'subtitulo', 'resumen', 'autor', 'fecha', 'cliente'):
        ap.add_argument('--' + k)
    a = ap.parse_args()

    md = open(a.markdown, encoding='utf8').read()
    meta, md = read_front_matter(md)
    for k in ('plantilla', 'titulo', 'subtitulo', 'resumen', 'autor', 'fecha', 'cliente'):
        if getattr(a, k):
            meta[k] = getattr(a, k)
    blocks = parse_blocks(md)
    if blocks and blocks[0][0] == 'h1':
        meta.setdefault('titulo', blocks[0][1])
        blocks = blocks[1:]
    template = meta.get('plantilla', 'portada')
    if template not in TEMPLATES:
        template = 'sin-portada' if 'sin' in template else 'portada'

    today = datetime.date.today()
    meta.setdefault('fecha', f'{today.day} de {MESES[today.month - 1]} de {today.year}')
    m = re.search(r'(\w+)\s+de\s+(\d{4})\s*$', meta['fecha'])
    meta['fecha_portada'] = (m.group(1).capitalize() + ' de ' + m.group(2)) if m else meta['fecha']
    if meta.get('cliente', '').lower() in ('none', 'no', '-', 'ninguno'):
        meta['cliente'] = ''

    out = os.path.abspath(a.out)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    toc = build_docx(template, out, meta, blocks, {})

    # Con portada: primera pasada a PDF para saber en qué página cae cada apartado del índice
    need_pages = template == 'portada' and toc
    if a.pdf or need_pages:
        tmp = tempfile.mkdtemp(prefix='a2r-doc-')
        if shutil.which('soffice') or os.path.exists('/Applications/LibreOffice.app'):
            if need_pages:
                pages = find_pages(to_pdf(out, tmp), toc, first_page=3)
                build_docx(template, out, meta, blocks, pages)
            if a.pdf:
                pdf = to_pdf(out, tmp)
                final = os.path.splitext(out)[0] + '.pdf'
                shutil.move(pdf, final)
                print(final)
        elif a.pdf:
            sys.exit('Falta LibreOffice (soffice) para generar el PDF.')
        shutil.rmtree(tmp, ignore_errors=True)
    print(out)


if __name__ == '__main__':
    main()
