#!/usr/bin/env python3
"""Genera data/revision/pertinencia.tsv y revision.tsv a partir de la exportacion completa de Brand24.

Insumos (data/fuente, no se publican):
  Brand24_STEVEN_CARDENAS_20260915-20261214.csv   exportacion completa (delimitador «;»)
  Pereira_clasificacion_auditoria.csv             primera auditoria (1.575 registros, por ID)

Reglas
  * Los 1.571 IDs de la primera auditoria conservan la decision y los codigos de la primera ronda
    (tablas_primera_ronda.py, traducidas de fila a ID).
  * Los IDs nuevos se clasifican aqui: pertinencia por reglas explicitas mas una lista manual
    (MANUAL_*), sentimiento dirigido a Steven y a otras figuras codificado a mano (SS_NUEVOS, SF_NUEVOS)
    y, para comentarios sin nombre propio, reglas lexicas auditables (columna `origen` = regla).
  * Un mismo ID repetido se cuenta una vez (se conserva la primera fila).

Codigos (igual que la primera ronda)
  sg  P positivo, N negativo, U neutral/informativo, M mixto, D no determinable
  obj S Steven, F otra figura nombrada, H figura del hilo sin nombrarla, A administracion municipal,
      G gobierno nacional/departamental o clase politica, C problematica de ciudad,
      E debate electoral general, I informativa, X indeterminado
  ss  sentimiento dirigido a Steven (solo menciones directas de terceros)
  sf  sentimiento dirigido a otra figura, p.ej. toro:n;valencia:u

Uso:  python3 -I data/revision/generar_revision.py
"""
import collections, csv, html, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.dirname(os.path.dirname(HERE))
import tablas_primera_ronda as T  # noqa: E402

csv.field_size_limit(10**9)
NUEVA = os.path.join(ROOT, 'data/fuente/Brand24_STEVEN_CARDENAS_20260915-20261214.csv')
VIEJA = os.path.join(ROOT, 'data/fuente/Pereira_clasificacion_auditoria.csv')

fix = T.fix
new_rows = list(csv.DictReader(open(NUEVA, encoding='utf-8-sig', newline=''), delimiter=';'))
for i, r in enumerate(new_rows, 1):
    r['fila'] = i
old_rows = {x['fila_csv']: x for x in csv.DictReader(open(VIEJA, encoding='utf-8-sig'))}
old_by_id = {}
for f in sorted(old_rows, key=int):
    old_by_id.setdefault(old_rows[f]['id'], f)  # primera fila de cada ID

# ---------------------------------------------------------------- utilidades
PLATAFORMA = {'TikTok': 'TikTok', 'Facebook': 'Facebook', 'X (Twitter)': 'X', 'Instagram': 'Instagram',
              'Websites': 'Sitios web', 'Blogs': 'Sitios web', 'Audio/Video': 'Audio y video'}

def texto(r):
    return fix(r['Content of posts'])

def es_propia(r):
    a = r['Author'].lower().replace(' ', '')
    return ('somosstevencardenas' in a or 'steven_cardenas' in a or 'stevencardenas1' in a)

def autor_figura(r):
    a = r['Author'].lower()
    if 'jvalenciamontoy' in a or a.startswith('juan carlos valencia montoya'):
        return 'valencia'
    if 'cristiantorocalle' in a:
        return 'toro'
    return ''

def hilo_de_steven(r):
    u = r['Link to the source'].lower()
    return any(k in u for k in ('somosstevencardenas', 'stevencardenas1', 'steven_cardenas'))

def letras(t):
    t = re.sub(r'\[[^\]]+\]', '', t)                 # marcadores de TikTok: [Regalo], [Aplausos]...
    t = re.sub(r'https?://\S+', '', t)
    return re.sub(r'[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]', '', t)

NOMBRE_STEVEN = re.compile(r'@?\b[eE]?st(?:e|i)ven\b(?:\s+c[aá]rdenas)?|\bc[aá]rdenas\b|stevencardenas|\b(?:doctor|doc\.?|dr\.?|se[nñ]or|sr\.?)\b', re.I)
CLAVE = re.compile(r'alcald|pereira|terremoto|gobierno|damnific|reconstru|demolici|predial|arriendo|subsidio|impuesto|candidat|elecci|concejo|gobernador|fondo milagro|aeropuerto|seguro|voto|steven|stiven', re.I)
SPAM = re.compile(r'whatsapp|wa\.me|\bvendo\b|\bse vende\b|s[ií]gueme|link en (mi )?bio|gana dinero|inversi[oó]n segura|criptomoneda', re.I)
HOMONIMO = re.compile(r'boca de pato|valencia grisales', re.I)
FUERA = re.compile(r'\b(machala|ecuador|guayaquil|quito|guatemala|m[eé]xico|jalisco|sinaloa|cjng|per[uú]|argentina|espa[nñ]a|venezuela)\b', re.I)

# -------------------------------------------------- decisiones manuales de la nueva exportacion
# Clave: fila de la exportacion nueva.
MANUAL_EXCLUIR = {
    182: 'Video sin texto que se pueda analizar',
    5156: 'Video sin texto que se pueda analizar',
    1979: 'Video sin texto que se pueda analizar',
    763: 'Homónimo: noticia judicial sobre otra persona llamada Juan Carlos Valencia Grisales',
    786: 'Homónimo: noticia judicial sobre otra persona llamada Juan Carlos Valencia Grisales',
    856: 'Homónimo: noticia judicial sobre otra persona llamada Juan Carlos Valencia Grisales',
    750: 'Homónimo: noticia judicial sobre otra persona llamada Juan Carlos Valencia Grisales',
    3734: 'Asunto de otro municipio (Dosquebradas)',
    5181: 'Asunto de otro municipio (Apía)',
    4352: 'Asunto de otro municipio (Dosquebradas)',
    3608: 'Asunto de otra ciudad (Barranquilla)',
    4778: 'Anuncio de venta de una casa sin relación con el debate público',
    1203: 'Condolencias sin relación con asuntos públicos',
    1218: 'Condolencias sin relación con asuntos públicos',
}

# Sentimiento dirigido a Steven en comentarios de terceros que lo nombran (p favorable, n critico, m mixto, u sin valoracion, d no determinable)
SS_NUEVOS = {int(k): v for k, v in (kv.split(':') for kv in (
        '57:p 86:n 90:p 94:u 139:p 248:p 298:u 327:p 346:p 347:p 384:u 399:p 400:p 486:p 498:n 560:p 635:p 665:n 722:u 734:p 741:p 749:u '
        '791:p 799:p 808:n 812:p 818:p 839:p 898:p 929:p 991:u 1016:p 1131:p 1141:m 1150:u 1165:p 1182:p 1193:p 1204:p 1222:m 1224:p 1380:p '
        '1631:u 1833:p 1891:u 1909:n 1934:n 1972:u 2019:p 2039:m 2071:p 2074:p 2087:p 2167:n 2168:n 2169:n 2227:p 2264:p 2275:p 2286:u 2291:p '
        '2406:u 2451:u 2453:n 2517:u 2828:n 2934:p 2960:p 2969:p 2979:p 2989:m 3039:n 3040:p 3047:u 3087:u 3164:u 3438:n 3476:u 3502:u 3517:p '
        '3528:p 3573:p 3597:n 3615:n 3671:p 3698:p 3782:u 3785:p 3786:u 3794:u 3799:p 3829:p 3881:n 3885:p 3906:u 3931:n 3938:d 3942:u 3954:p '
        '4051:p 4073:p 4078:p 4102:p 4104:p 4119:p 4121:p 4196:p 4232:p 4262:p 4340:p 4355:n 4365:p 4398:u 4415:p 4423:d 4525:n 4621:u 4660:p 4668:p'
    ).split())}
# Cuando el comentario que nombra a Steven habla de otro asunto, objetivo principal
SS_OBJ_NUEVOS = {94: 'C', 722: 'C', 1150: 'C', 1631: 'C', 1972: 'A', 2286: 'C', 2406: 'C', 2451: 'C', 3047: 'C', 3087: 'C', 3476: 'C', 3906: 'C',
                 4398: 'C', 4621: 'C', 384: 'C', 3164: 'X', 3938: 'X', 4423: 'X', 1891: 'X', 3794: 'E', 3782: 'E'}
SS_NOTAS_NUEVAS = {
    86: 'Ironía: cuestiona que "done abrazos"', 498: 'Le reprocha no usar el transporte público', 665: 'Descalificación personal',
    808: 'Lo acusa de hacer campaña con la tragedia', 1909: 'Discrepa: dice que le quita responsabilidad al Gobierno nacional',
    1934: 'Le responde con datos que los subsidios vienen del Gobierno nacional', 2167: 'Lo vincula con el candidato al que apoyó',
    2168: 'Lo acusa de lavarle la cara al Fondo Milagro', 2169: 'Lo acusa de callar frente al Gobierno nacional', 2453: 'Reclama propuestas',
    2828: 'Discrepa de su afirmación sobre el diagnosticentro', 3039: 'Le reprocha no haber planteado sus argumentos como concejal',
    3438: 'Discrepa de su enfoque sobre la cultura', 3597: 'Dice que ya está trabajando una candidatura', 3615: 'Lo acusa de usar la tragedia para la campaña',
    3881: 'Reparo por el formato de una entrevista', 3931: 'Duda de sus intenciones ("lobos con piel de oveja")', 4355: 'Le reprocha su paso por el Concejo',
    4525: 'Dice que hace política con la tragedia', 1222: 'Elogia su pragmatismo pero cuestiona su silencio frente al Gobierno nacional',
    2039: 'Pide coherencia entre campaña y gobierno', 2989: 'Buena persona, pero lo ve atado a círculos políticos', 1141: 'De acuerdo, pero pregunta por medidas efectivas',
}
FLAG_NUEVAS = {}

# Otras figuras en la nueva exportacion (fila -> sf, sg, obj)
SF_NUEVOS = {
    2251: ('valencia:n', 'N', 'F'), 2418: ('toro:u', 'U', 'I'), 2939: ('valencia:p', 'P', 'F'), 2949: ('valencia:p', 'P', 'F'),
    3592: ('grisales:u', 'U', 'I'),
    427: ('toro:n', 'N', 'F'), 778: ('toro:u', 'U', 'I'), 963: ('valencia:u', 'U', 'I'), 1219: ('valencia:u', 'U', 'I'), 2956: ('toro:p', 'P', 'F'),
    3635: ('valencia:u', 'U', 'I'), 3655: ('valencia:u', 'U', 'I'), 3672: ('valencia:u', 'U', 'I'), 3724: ('valencia:u', 'U', 'I'), 4089: ('valencia:u', 'U', 'I'),
    4225: ('valencia:u', 'U', 'I'), 3961: ('toro:u', 'U', 'I'), 4234: ('toro:u', 'U', 'I'), 4258: ('toro:u', 'U', 'I'), 4322: ('toro:u', 'U', 'I'),
    4266: ('valencia:u', 'U', 'I'), 4666: ('valencia:u', 'U', 'I'), 5126: ('valencia:u', 'U', 'I'), 5127: ('valencia:u', 'U', 'I'), 5137: ('toro:u', 'U', 'I'),
    2951: ('toro:p', 'P', 'F'), 2952: ('toro:p', 'P', 'F'), 2953: ('toro:p', 'P', 'F'), 2954: ('toro:p', 'P', 'F'), 2955: ('toro:p', 'P', 'F'),
    2957: ('toro:p', 'P', 'F'), 2958: ('toro:p', 'P', 'F'), 3078: ('toro:n;trejos:n', 'N', 'F'), 3138: ('valencia:n', 'N', 'F'),
}

# --------------------------------------------------------------- lexico para comentarios sin nombre
NEG2 = re.compile(r'\b(farsante\w*|mentir\w*|mentiroso\w*|oportunist\w*|politiquer\w*|payas\w*|ladr\w*|robo\w*|rob[oó]|corrupt\w*|incompetent\w*|vergonz\w*|asco|no sirve\w*|decepci\w*|demagog\w*|abus\w*|descarad\w*|aprovechad\w*|desgraciad\w*|hp|hijueput\w*|gonorrea|mierd\w*|inutil\w*|in[uú]til\w*|nefast\w*|ni un voto|culp\w*|ladrones|rata\w*|negligen\w*|ausencia|lentitud|lent[oa]s?|abandon\w*|mentira\w*|burla\w*)\b', re.I)
POS2 = re.compile(r'\b(gracias|bendic\w*|dios lo|felicit\w*|admiro|admiraci[oó]n|excelente\w*|bravo|orgullo\w*|apoyo|[eé]xitos|tiene (toda la )?raz[oó]n|cuente con|mi voto|futuro alcalde|pr[oó]ximo alcalde|buen trabajo|bonito|hermos\w*|lindo|maravill\w*|te quiero|vamos|firmes|siga as[ií]|ejemplo|crack|tipazo|le creo|as[ií] es|qu[eé] bueno|me gusta|mejor)\b', re.I)

def regla_nueva(r, tema_fig):
    """sg y objetivo para comentarios que no nombran a ninguna figura."""
    t = texto(r).lower()
    neg = len(NEG2.findall(t)) + len(T.NEG.findall(t)); pos = len(POS2.findall(t)) + len(T.POS.findall(t))
    if neg and not pos: sg = 'N'
    elif pos and not neg: sg = 'P'
    elif pos and neg: sg = 'M'
    else: sg = 'U'
    if re.search(r'alcald[ií]a|alcalde|salazar|administraci[oó]n|secretar[ií]a|municipio|concejo', t): obj = 'A'
    elif re.search(r'gobierno|presidente|abelardo|petro|gobernad|fondo milagro|ungrd|congreso|senador', t): obj = 'G'
    elif re.search(r'terremoto|damnific|predial|subsid|arriendo|arrend|canon|servicio|agua|demolici|aeropuerto|v[ií]as?\b|movilidad|trancon|seguridad|desempleo|empleo', t): obj = 'C'
    elif re.search(r'candidat|aspirant|campa[nñ]a|elecci|alcald[ií]a 2027|\bvoto|alcalde de pereira', t): obj = 'E'
    elif tema_fig: obj = 'H'
    else: obj = 'X'
    if obj == 'A' and sg == 'P': obj = 'H' if tema_fig else 'E'
    return sg, obj

OWN_N = re.compile(r'alcald|administraci[oó]n|derroch|exigim|exigir|necesitamos respuestas|responsab|incumpl|no estamos cerca|abandon|ineficien|culp|falta de|sin respuesta|deuda|demolici\w+ .*no|lento', re.I)
OWN_P = re.compile(r'gracias|so[nñ]ar|levant|junt|entregas?|hogares|feliz|belleza|natilla|navidad|nuestra|pereirano', re.I)

def regla_propia(r):
    t = texto(r)
    if OWN_N.search(t): return 'N', 'A'
    if OWN_P.search(t): return 'P', 'C'
    return 'U', 'I'

# ----------------------------------------------------------------------- primera ronda por ID
def primera_ronda(f):
    """(incluido, motivo, codigos) para una fila de la primera exportacion, con las tablas de la primera ronda."""
    x = old_rows[f]
    inc = (x['estado_pertinencia'] == 'incluido' and f not in T.EXCLUIR) or f in T.REINCLUIR
    motivo = T.EXCLUIR.get(f) or T.REINCLUIR.get(f) or x['motivo']
    if not inc:
        return False, motivo, None
    own = x['publicacion_propia_steven'] == 'Sí' or f in ('153', '688')
    sg = obj = ss = sf = nota = ''
    if own:
        sg, obj = T.OWN[f]; origen = 'manual-propia'
    elif f in T.SS:
        ss = T.SS[f]; sg = T.SS_SG[ss]; obj = T.SS_OBJ.get(f, 'S')
        if ss == 'u' and f in T.SG_U_N: sg = 'N'
        if f in T.SS_OBJ and ss in 'pn': obj = 'S'
        origen = 'manual-steven'; nota = T.SS_NOTA.get(f, '')
    elif f in T.SF:
        sf = T.SF[f]
        sgs = [p.split(':')[1] for p in sf.split(';')]
        sg = {'p': 'P', 'n': 'N', 'u': 'U', 'd': 'D'}[sgs[0]]
        obj = 'F' if sgs[0] in 'pn' else ('I' if x['tipo'] in ('Article', 'Video', 'Post', 'Tweet', 'Reels') and sgs[0] == 'u' else 'F')
        origen = 'manual-figura'
    elif f in T.CTX_OVERRIDE:
        sg, obj, nota = T.CTX_OVERRIDE[f]; origen = 'manual-contexto'
    else:
        sg, obj, nota = T.ctx_rules(x); origen = 'regla'
    if f in T.REINCLUIR and origen == 'regla':
        origen = 'regla-reincluido'
    flag = 'veeduria' if f in T.FLAG_VEEDURIA else ('protesta' if f in T.FLAG_PROTESTA else '')
    return True, motivo, [sg, obj, ss, sf, origen, flag, nota]

# ------------------------------------------------------------------- nuevos IDs
def clasificar_nueva(r):
    f = r['fila']
    t = texto(r); titulo = fix(r['Title']); ctx = fix(r['Context'])
    todo = f'{titulo} {t}'
    plat = PLATAFORMA.get(r['Domain group'], 'Sitios web')
    comentario = r['Specific type'] == 'Comment'
    propia = es_propia(r)
    figura_propia = autor_figura(r)
    en_hilo = hilo_de_steven(r)

    if f in MANUAL_EXCLUIR:
        return False, MANUAL_EXCLUIR[f], None
    if HOMONIMO.search(todo) or HOMONIMO.search(ctx):
        return False, 'Homónimo: noticia judicial sobre otra persona llamada Juan Carlos Valencia Grisales', None
    if FUERA.search(todo) and not re.search(r'pereira|risaralda|colombia', todo, re.I):
        return False, 'Territorio ajeno a Pereira', None

    es_figura_otra = f in SF_NUEVOS
    if propia:
        sg, obj = regla_propia(r)
        return True, 'Publicación de la cuenta de Steven', [sg, obj, '', '', 'regla-propia', '', '']
    if SPAM.search(t):
        return False, 'Publicidad o mensaje comercial sin relación con el debate público', None

    if comentario:
        sol = NOMBRE_STEVEN.sub('', t)
        L = letras(sol) if f in SS_NUEVOS else letras(t)
        # un comentario que solo etiqueta a Steven no dice nada
        if f in SS_NUEVOS and len(letras(NOMBRE_STEVEN.sub('', t))) < 3 and SS_NUEVOS[f] == 'd':
            return False, 'Solo etiqueta a Steven, sin contenido', None
        if len(L) < 15 and not (CLAVE.search(t) and len(L) >= 8):
            return False, 'Reacción breve (emoji, saludo o frase corta) sin contenido analizable', None

    # --- codificacion de lo incluido
    if f in SS_NUEVOS:
        ss = SS_NUEVOS[f]
        sg = T.SS_SG[ss]
        obj = SS_OBJ_NUEVOS.get(f, 'S')
        return True, 'Comentario que nombra a Steven', [sg, obj, ss, '', 'manual-steven', '', SS_NOTAS_NUEVAS.get(f, '')]
    if f in SF_NUEVOS:
        sf, sg, obj = SF_NUEVOS[f]
        return True, 'Menciona a otra figura del estudio', [sg, obj, '', sf, 'manual-figura', '', '']
    tema_fig = en_hilo or ('somosstevencardenas' in ctx.lower())
    if comentario:
        sg, obj = regla_nueva(r, tema_fig)
        motivo = 'Comentario en un video de la cuenta de Steven' if en_hilo else 'Comentario sobre la situación de Pereira'
        return True, motivo, [sg, obj, '', '', 'regla', '', '']
    # publicaciones, notas y videos de terceros o de otras figuras
    sg, obj = ('U', 'I')
    if figura_propia:
        sg, obj = regla_propia(r)
        return True, f'Publicación de la cuenta de {figura_propia}', [sg, obj, '', '', 'regla-propia', '', '']
    return True, 'Publicación o nota informativa sobre Pereira', [sg, obj, '', '', 'regla', '', '']

# ------------------------------------------------------------------------ principal
vistos = {}
pert = []     # id, fila, primera_auditoria, decision, motivo, via
revi = []     # id, fila, sg, obj, ss, sf, origen, flag, nota
for r in new_rows:
    i = r['id']
    if i in vistos:
        pert.append([i, r['fila'], 'duplicado', 'excluir', f'ID repetido (misma publicación que la fila {vistos[i]})', 'duplicado'])
        continue
    vistos[i] = r['fila']
    if i in old_by_id:
        f = old_by_id[i]
        ini = old_rows[f]['estado_pertinencia']
        inc, motivo, cod = primera_ronda(f)
        via = 'primera-auditoria' if (inc == (ini == 'incluido') and f not in T.REINCLUIR and f not in T.EXCLUIR) else 'revision'
    else:
        ini = 'nuevo'
        inc, motivo, cod = clasificar_nueva(r)
        via = 'nueva-exportacion'
    pert.append([i, r['fila'], ini, 'incluir' if inc else 'excluir', motivo, via])
    if inc:
        revi.append([i, r['fila']] + cod)

def escribir(nombre, cab, filas):
    with open(os.path.join(HERE, nombre), 'w', encoding='utf-8', newline='') as fh:
        w = csv.writer(fh, delimiter='\t', lineterminator='\n')
        w.writerow(cab)
        w.writerows([[str(c).replace('\t', ' ').replace('\n', ' ') for c in fila] for fila in filas])

escribir('pertinencia.tsv', ['id', 'fila', 'primera_auditoria', 'decision', 'motivo', 'via'], pert)
escribir('revision.tsv', ['id', 'fila', 'sg', 'obj', 'ss', 'sf', 'origen', 'flag', 'nota'], revi)

c = collections.Counter
print(len(new_rows), 'filas;', len(vistos), 'IDs únicos;', sum(1 for p in pert if p[3] == 'incluir'), 'incluidos')
print('por vía y decisión', c((p[5], p[3]) for p in pert))
print('motivos de exclusión (nueva exportación)', c(p[4][:60] for p in pert if p[5] == 'nueva-exportacion' and p[3] == 'excluir').most_common(12))
print('origen', c(x[6] for x in revi)); print('sg', c(x[2] for x in revi)); print('obj', c(x[3] for x in revi))
