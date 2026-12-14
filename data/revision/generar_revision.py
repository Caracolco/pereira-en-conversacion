#!/usr/bin/env python3
"""Genera data/revision/revision.tsv y pertinencia.tsv.

Los codigos de los registros con mencion directa (Steven, otras figuras), las
publicaciones propias y los reincluidos se asignaron manualmente (tablas MANUAL_*).
Para los comentarios contextuales (sin nombre propio) se aplican reglas lexicas
auditables y una lista de excepciones manuales (CTX_OVERRIDE). La columna `origen`
deja constancia de cual via se uso en cada fila.

Codigos
  sg  sentimiento general de la publicacion: P positivo, N negativo, U neutral/informativo,
      M mixto, D no determinable
  obj objetivo: S Steven, F otra figura nombrada, H figura del hilo sin nombrarla,
      A administracion municipal, G gobierno nacional/departamental o clase politica,
      C problematica de ciudad, E debate electoral general, I informativa, X indeterminado
  ss  sentimiento dirigido a Steven (solo menciones directas de terceros): p n m u d
  sf  sentimiento dirigido a otra figura, p.ej. toro:n;valencia:n
Uso:  python3 -I data/revision/generar_revision.py
"""
import csv, html, re, sys, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'data', 'fuente', 'Pereira_clasificacion_auditoria.csv')
rows = {x['fila_csv']: x for x in csv.DictReader(open(SRC, encoding='utf-8-sig'))}

def fix(s):
    s = html.unescape(s or '')
    try: return s.encode('latin-1').decode('utf-8')
    except Exception: return s

# ---------------- pertinencia (cambios sobre la primera auditoria) ----------------
REINCLUIR = {
 '153': 'Publicacion propia de Steven en Instagram (@stevencardenas1)',
 '688': 'Publicacion propia de Steven en Instagram (@stevencardenas1)',
}
for f in '1424 1425 1427 1431 1432 1433 1434 1436 1437 1438 1439 1441 1442 1443 1444 1445 1446 1458'.split():
    REINCLUIR[f] = 'Comentario en entrevista/video de Steven Candenas; la primera auditoria lo excluyo por falta de vinculo, pero el hilo es suyo'.replace('Candenas','Cardenas')
for f in '759 783 799 808 809 936 941 944 1354'.split():
    REINCLUIR[f] = 'Comentario en un video de la cuenta propia de Steven en TikTok (@somosstevencardenas)'
for f in '12 16 34 32 138 649 652 1037 1287 1323'.split():
    REINCLUIR[f] = 'Conversacion sobre candidaturas o campana a la Alcaldia de Pereira 2027 / reconstruccion; sin homonimia'
EXCLUIR = {
 '118': 'Homonimia territorial: candidatura en Soledad (Atlantico)',
 '720': 'Spam / enlace de suscripcion sin contenido',
 '721': 'Enlace de imagen sin contenido',
 '802': 'Spam / enlace de suscripcion sin contenido',
 '803': 'Enlace de imagen sin contenido',
 '832': 'Etiqueta sin contenido',
 '833': 'Etiqueta sin contenido',
 '846': 'Etiqueta sin contenido',
 '850': 'Spam / enlace de suscripcion sin contenido',
 '754': 'Aviso automatico de la plataforma, no es un comentario',
 '1034': 'Mensaje religioso masivo sin relacion con Pereira',
 '1340': 'Texto estandar de un programa (invitacion a comentar)',
 '1284': 'Comentario nacional sobre otro actor; no se refiere a Pereira',
 '1521': 'Noticia judicial sobre Dosquebradas',
 '1069': 'Noticia criminal (FBI) sin relacion con Pereira ni con las elecciones',
 '1058': 'Comentario sobre funcionario de Dosquebradas',
 '1576': 'Comentario sobre candidatura en otro municipio (Cartago)',
}

# ---------------- Steven: terceros (81 + variantes rescatadas) ----------------
SS = {
 '15':'u','35':'u','36':'u','37':'u','38':'u','40':'u','45':'u','46':'u','47':'u','48':'u','50':'u','51':'u','53':'u','56':'u',
 '64':'u','65':'u','66':'u','67':'u','68':'u','70':'u','82':'p','86':'u','108':'u','125':'n','131':'u','134':'n','139':'m','142':'u',
 '144':'u','146':'n','148':'n','149':'u','150':'n','151':'n','166':'n','638':'n','648':'n','650':'n','657':'n','658':'u','660':'n',
 '663':'u','665':'u','666':'u','667':'n','669':'u','670':'u','671':'u','672':'m','673':'u','674':'u','676':'m','677':'p','680':'n',
 '681':'u','682':'u','1033':'m','1035':'n','1101':'p','1245':'p','1308':'u','1313':'m','1428':'u','1447':'u','1459':'u','1460':'n',
 '1461':'n','1462':'u','1463':'p','1465':'p','1470':'u','1471':'n','1476':'u','1511':'u','1512':'u','1515':'u','1516':'u','1517':'u',
 '1563':'u','1573':'u','1574':'p',
 # variantes de nombre rescatadas (Stiven / Steven solo, en hilo propio)
 '1191':'p','1228':'n','1434':'p','1441':'p','1445':'p','1446':'p',

}
SS_OBJ = {  # objetivo principal del comentario cuando no es Steven mismo
 '37':'G','38':'A','108':'A','131':'A','134':'G','142':'G','144':'C','149':'C','150':'G','151':'G','658':'G','660':'G','663':'C','665':'A',
 '666':'C','669':'G','670':'C','671':'G','673':'C','674':'A','681':'A','682':'A','1033':'A','1035':'G','1308':'C','1313':'G','1470':'C',
 '1476':'X','1511':'C','1512':'C','1515':'C','1516':'C','1517':'A','1563':'A','1573':'A','36':'C','86':'C',
 '15':'I','35':'I','40':'I','45':'I','46':'I','47':'I','48':'I','50':'I','51':'I','53':'I','56':'I','64':'I','65':'I','66':'I','67':'I','68':'I','70':'I',
 '1428':'I','1447':'I','1459':'I',
}
SG_U_N = set('38 108 131 658 666 669 674 681 1308 1470 1476 1517 1563 1573 663 671'.split())
SS_SG = {'p':'P','n':'N','m':'M','u':'U','d':'D'}
SS_NOTA = {
 '35':'Denuncia ante la Procuraduria atribuida a la Red de Veedurias: alegacion, no hecho probado',
 '40':'Columna de opinion sobre una sospecha: no es un hecho probado',
 '45':'Alegacion de veeduria; no hay irregularidad establecida','46':'Alegacion de veeduria; no hay irregularidad establecida','47':'Alegacion de veeduria; no hay irregularidad establecida',
 '48':'Alegacion de veeduria; no hay irregularidad establecida','50':'El propio texto aclara que no se ha establecido irregularidad','51':'Alegacion de veeduria; no hay irregularidad establecida',
 '53':'Alegacion de veeduria; no hay irregularidad establecida',
 '56':'Brand24 la marca Positivo; el texto es informativo/de cuestionamiento, no una valoracion favorable',
 '64':'Publicacion casi identica a 65,66,67,68,70 (misma cuenta)','65':'Replica textual de 64','66':'Replica textual de 64','67':'Replica textual de 64','68':'Replica textual de 64','70':'Replica textual de 64',
 '134':'Critica a la forma de actuar de Steven (selectiva)','139':'Reconoce fortaleza pero critica su discurso','146':'Insulto / descalificacion',
 '150':'Lo acusa de hacer campana y de criticar solo al Alcalde','151':'Cuestiona silencio frente al Gobierno nacional','660':'Critica la selectividad de sus criticas',
 '667':'Plural "Oportunistas"; se atribuye a Steven por el hilo (confianza media)','671':'Debate sobre responsabilidad nacional vs local; no valora a Steven directamente',
 '672':'Aprecia las denuncias pero sospecha aspiracion politica','676':'Cuestiona su idoneidad sin descalificarlo','1033':'Valida la critica a la Alcaldia pero pide equilibrio',
 '1101':'Preferencia compartida entre Toro y Steven; no equivale a intencion de voto','1313':'Valida la critica a la Alcaldia pero pide equilibrio',
 '682':'Desacuerdo de politica publica (predial); no es juicio personal','1515':'Desacuerdo de politica publica (pico y placa); no es juicio personal','1516':'Desacuerdo de politica publica (pico y placa)',
 '1228':'Variante "Stiven Cardenas": insinuacion sobre financiacion de campana; sin evidencia en el texto',
 '1191':'Variante "STIVEN CARDENAS"','1434':'Solo el nombre "Steven" en hilo propio','1441':'"stiven" en hilo propio','1445':'"Doctor Cardenas" en hilo propio','1446':'"Steven" en hilo propio',
 '1458':'Entrevista a Steven (hilo propio)','1431':'Felicitacion en entrevista de Steven (hilo propio)','1425':'Valoracion ambivalente: "no es de mis agrados pero..."','1433':'Alude a "bonos" en hilo de Steven; insinuacion sin evidencia',
 '1444':'Reproche por entrevistar a un invitado (hilo propio)','1442':'Pide transparencia en las ayudas (hilo propio)',
}

# ---------------- Steven: publicaciones propias (39 con las 2 de Instagram) ----------------
OWN = {  # fila: (sg, obj)
 '39':('N','A'),'87':('M','C'),'105':('U','I'),'107':('P','C'),'112':('N','A'),'113':('N','A'),'122':('U','A'),'126':('M','A'),'152':('U','I'),
 '153':('N','A'),'154':('N','A'),'659':('M','A'),'668':('U','C'),'675':('N','A'),'685':('N','A'),'688':('N','A'),'800':('U','I'),'801':('U','C'),
 '950':('U','I'),'1031':('N','A'),'1036':('N','A'),'1293':('U','I'),'1314':('N','A'),'1315':('N','A'),'1316':('N','A'),'1318':('U','X'),
 '1348':('M','A'),'1355':('U','I'),'1435':('U','I'),'1464':('P','A'),'1474':('U','A'),'1477':('U','C'),'1487':('U','I'),'1493':('U','A'),
 '1518':('U','A'),'1520':('N','A'),'1538':('N','A'),'1570':('N','A'),'1575':('U','C'),
}
# ---------------- Otras figuras ----------------
SF = {
 '6':'toro:n','10':'toro:u','17':'toro:p','18':'toro:u','60':'toro:d','69':'toro:u','1084':'toro:u','1090':'toro:p','1113':'toro:p','1201':'toro:p','1210':'toro:p',
 '1281':'toro:p','1283':'toro:p','1344':'toro:u;trejos:u','1395':'toro:p','1401':'toro:u;valencia:u;trejos:u','1415':'toro:u','1419':'toro:u','1420':'toro:p','1421':'toro:u','1423':'toro:u',
 '1429':'toro:u','1485':'toro:u','1488':'toro:u','1501':'toro:u','1513':'toro:u',
 '61':'valencia:p','76':'valencia:p','79':'valencia:u','80':'valencia:u','83':'valencia:u','98':'valencia:p','104':'valencia:u','1077':'valencia:p','1216':'valencia:u',
 '1336':'valencia:p','1339':'valencia:u','1379':'valencia:u','1380':'valencia:p','1382':'valencia:p','1383':'valencia:u','1392':'valencia:p','1403':'valencia:u',
 '1406':'valencia:u','1473':'valencia:u;trejos:u','1254':'valencia:n','1359':'trejos:u',
}
# ---------------- Contextuales: reglas ----------------
NEG = re.compile(r'\b(rata|ratas|ladr[oó]n|ladrones|robar|robando|roba|corrupt\w*|bandid\w*|lamb[oó]n|lame\w*|politiquer\w*|politikero|payaso\w*|mentiros\w*|nefast\w*|incompetent\w*|mediocr\w*|asco|sabandija|hp|hijueput\w*|malparid\w*|oportunist\w*|descarad\w*|desgracia|p[eé]sim\w*|vergüenza|dinosaurio|petardo|bodega|arrodill\w*|cafres?|tibios?|brutalidad|quemado|pasquines|vendidos?|mierd\w*|ni locos?|no gracias|por este no|no se vota|m[aá]s de lo mismo|los mismos|mismos de siempre|nada que ver|ni riesgo|no m[aá]s)\b', re.I)
POS = re.compile(r'\b(excelente\w*|mejor opci[oó]n|mejor candidato|mejor gerente|pr[oó]ximo alcalde|mi voto|tiene mi voto|cuente con mi voto|bendic\w*|felicit\w*|gran persona|buen candidato|respetos|firme con|gran profesional|vamos con toda|pa delante|buena vibra|joven|visionario|l[ií]der|mi candidato|mi alcalde|alcalde favorito)\b', re.I)
CTX_OVERRIDE = {  # fila: (sg, obj, nota)
 '13':('U','I','Titular informativo'),'20':('U','E','Comentario sin valoracion'),'29':('P','E','Elogio a Matador'),'31':('P','E','Elogio a Matador'),
 '42':('U','I','Titular de Infobae sobre alegacion de veeduria'),'43':('U','I','Replica del titular 42'),'44':('U','I','Replica del titular 42'),'49':('U','I','Replica del titular 42'),
 '52':('U','I','Titular informativo sobre la alegacion de veeduria'),'54':('U','I','Replica del titular 42'),
 '57':('U','E','Opinion sobre relevo generacional'),'58':('N','X','Insulto generico'),'59':('N','X','Insulto generico'),'85':('N','G','Critica de pagos pendientes a damnificados (otras regiones)'),
 '97':('P','E','Apoyo a una candidatura de la U'),'103':('U','I','Dato biografico'),'132':('N','E','Descalificacion de un candidato no nombrado'),'133':('N','E','Descalificacion'),
 '136':('U','E','Comentario partidista'),'137':('U','X','Alude a Cali/Bogota'),'147':('N','E','Satira entre Matador y otro actor'),'163':('N','E','Descalificacion'),
 '634':('N','E','Descalificacion'),'641':('N','E','Descalificacion'),'645':('N','G','Exige retirar a un funcionario'),'651':('N','G','Reclamo por subsidios de reconstruccion'),
 '656':('N','G','Critica a la clase politica por usar la tragedia'),'661':('N','A','Critica al Alcalde'),'691':('N','G','Critica a dirigentes frente al Gobierno nacional'),'708':('P','E','Apoyo a un candidato'),
 '752':('N','E','Rechazo a los nombres que suenan'),'753':('U','I','Nota sobre candidatura a la Gobernacion'),'798':('P','E','Preferencia por un candidato a la Gobernacion'),'804':('P','E','Elogio a un exgobernador'),
 '807':('N','E','Descalificacion'),'810':('P','E','Apoyo a un candidato'),'815':('U','E','Comentario breve'),'819':('P','E','Elogio a un exgobernador'),'824':('N','E','Critica a aspirantes que aparecen tras el terremoto'),
 '826':('P','E','Apoyo a un candidato a la Gobernacion'),'837':('P','E','Apoyo a un candidato a la Gobernacion'),'844':('P','E','Apoyo a aspirante al Concejo'),'845':('P','E','Elogio a un concejal'),
 '851':('U','I','Presentacion de un programa de opinion'),'1038':('N','E','Acusacion contra Matador / Pacto Historico'),'1042':('P','H','Felicitacion'),
 '1046':('U','H','Emoji'),'1048':('N','E','Cuestiona la actuacion de una persona frente al terremoto'),'1051':('U','E','Especulacion sobre aspiracion'),'1052':('P','E','Invita a Matador a lanzarse'),
 '1056':('U','E','Registro de un evento politico'),'1057':('P','E','Apoyo a Matador'),'1059':('N','E','Descalificacion de candidatos'),'1060':('N','H','Respuesta a otro usuario (no es Steven Cardenas)'),
 '1062':('N','H','Cuestiona experiencia'),'1063':('N','H','Cuestiona experiencia'),'1072':('P','E','Apoyo a un proceso'),'1079':('M','H','Aprecio personal pero cuestiona el merito'),'1085':('P','E','Preferencia por Joan Manuel Rios'),
 '1095':('N','G','Critica a las maquinarias politicas'),'1096':('U','C','Debate sobre turismo'),'1121':('N','E','Insinuacion sobre contratistas'),'1124':('N','E','Insinuacion de campana con ayudas'),'1135':('P','H','Defiende al aspirante'),
 '1143':('P','E','Apoyo a Joan Manuel Rios'),'1145':('P','E','Apoyo a Joan Manuel Rios'),'1147':('M','H','Reconoce gestion pero duda de su preparacion'),'1169':('P','E','Apoyo a Joan Manuel Rios'),'1181':('P','H','Elogia su gestion como secretario'),
 '1185':('N','H','Insinuacion sobre contratos'),'1186':('N','G','Columna de opinion critica al Alcalde y a la senadora'),'1220':('N','C','Cuestiona el destino de recursos de damnificados'),'1244':('N','C','Cuestiona el destino de recursos de damnificados'),
 '1223':('U','E','Menciona a Diana Grisales (no es Paola Andrea Grisales)'),'1248':('P','E','Elogio a Diana Cristina Grisales (no es Paola Andrea Grisales)'),
 '1255':('M','H','Compara dos perfiles; menciona al apellido Cardenas sin nombre completo'),'1263':('P','E','Apoyo a Joan Manuel Rios'),'1276':('N','A','Reclamo por el predial'),'1279':('N','A','Reclamo por el predial'),
 '1310':('P','E','Propone a Matador'),'1312':('N','E','Alegacion no verificada sobre un candidato no identificado'),'1319':('N','E','Alegacion no verificada sobre un precandidato no identificado'),
 '1320':('N','E','Alegacion no verificada sobre un candidato'),'1321':('N','E','Alegacion no verificada sobre un precandidato'),'1322':('N','E','Alegacion no verificada sobre un candidato'),
 '1324':('N','E','Alegacion no verificada sobre un candidato'),'1325':('N','E','Alegacion no verificada sobre un candidato'),'1326':('U','E','Pregunta'),'1327':('N','E','Alegacion no verificada sobre un candidato'),
 '1330':('N','E','Alegacion no verificada sobre un candidato'),'1331':('U','I','Dato sobre aspirantes'),'1332':('N','E','Alegacion no verificada sobre un candidato'),'1333':('P','E','Propone a Matador'),
 '1342':('U','I','Articulo sobre el Fondo Milagro'),'1349':('N','G','Critica a la clase politica'),'1358':('N','X','Critica la produccion de un programa'),'1362':('P','H','Apoyo'),
 '1366':('N','E','Critica a quienes hablan de candidatos en vez de ayudar'),'1397':('P','E','Apoyo a un aspirante'),'1398':('U','I','Nota sobre nombramiento'),'1409':('U','I','Titular sobre el pulso por la Alcaldia'),
 '1413':('U','X','Comentario general'),'1414':('N','E','Critica a una aspirante por un error de geografia'),'1416':('N','A','Critica al Alcalde'),'1422':('N','A','Critica a la administracion'),
 '1426':('P','I','Agradecimiento por un programa'),'1440':('N','C','Alerta por el agua'),'1466':('U','I','Noticia sobre renuncia de secretario de gobierno'),'1467':('U','I','Noticia sobre renuncia de secretario de gobierno'),
 '1486':('N','C','Reclamo por subsidios de arriendo'),'1489':('N','A','Reclamo a la Alcaldia'),'1491':('N','A','Reclamo a la Alcaldia'),'1514':('N','E','Critica a la adulacion de posibles candidatos'),
 '1500':('U','X','Oracion'),'1075':('N','H','Dice no conocer al aspirante ni su trabajo comunitario'),'1167':('N','H','Responde que ser joven no implica ser bueno'),
 '1425':('M','H','Comentario en hilo de Steven sin nombrarlo: "no es de mis agrados pero..."'),'1433':('N','H','Comentario en hilo de Steven sin nombrarlo; insinuacion sin evidencia'),
 '1431':('P','H','Comentario en hilo de Steven sin nombrarlo'),'1442':('U','H','Comentario en hilo de Steven: pide transparencia en las ayudas'),'1444':('N','H','Comentario en hilo de Steven: reproche por el invitado'),'1458':('P','H','Comentario en hilo de Steven sin nombrarlo'),'1171':('P','H','Aplausos'),'1117':('N','X','Critica a alguien que bloquea en redes (sin nombre)'),'1117b':('N','X',''),
 '1370':('N','X','Insulto generico'),'1374':('N','X','Insulto generico'),'1375':('N','X','Insulto'),'1377':('N','X','Critica'),'1386':('N','X','Critica'),'1387':('N','X','Critica'),
 '1388':('U','X','Insinuacion'),'1389':('N','E','Reclama caras nuevas'),'1390':('N','H','Pregunta por proyectos'),'1396':('P','H','Apoyo'),'1402':('U','X','Comentario breve'),'1404':('U','X','Risas'),'1405':('N','X','Critica'),'1407':('N','E','Critica a los de siempre'),'1408':('N','E','Critica al discurso electoral'),
}
FLAG_VEEDURIA = set('35 40 45 46 47 48 50 51 53 56 64 65 66 67 68 70 42 43 44 49 52 54'.split())
FLAG_PROTESTA = set('1312 1319 1320 1321 1322 1323 1324 1325 1327 1330 1332'.split())

def ctx_rules(x):
    t = fix(x['texto_original']).lower()
    fig = x['figuras_en_contexto']
    neg = len(NEG.findall(t)); pos = len(POS.findall(t))
    if neg > pos and pos == 0: sg = 'N'
    elif pos > neg and neg == 0: sg = 'P'
    elif pos and neg: sg = 'M'
    else: sg = 'U'
    if re.search(r'(quien es|qui[eé]n es|ni idea|no lo conoce|no s[eé] qui[eé]n|primer vez que lo oigo|desconocido|nunca (lo )?(hab[ií]a )?(escuch|o[ií]))', t):
        sg = 'U'
    if fig and x['plataforma'] == 'Facebook' and x['tipo'] == 'Comment': obj = 'H'
    elif re.search(r'matador|tamayo|mario mar[ií]n|joan manuel|r[ií]os|zuluaga|carvajal|candidat|aspirant|campa[nñ]a|voto|elecci', t): obj = 'E'
    elif re.search(r'alcald[ií]a|alcalde|salazar|administraci[oó]n|secretar|municip', t): obj = 'A'
    elif re.search(r'gobierno|presidente|abelardo|gobernad|fondo milagro|senador|nore[nñ]a', t): obj = 'G'
    elif re.search(r'terremoto|damnific|predial|subsid|arriendo|servicio|agua|demolici', t): obj = 'C'
    else: obj = 'X'
    return sg, obj, ''

reinc = set(REINCLUIR); excl = set(EXCLUIR)
def final_included(f):
    x = rows[f]
    return (x['estado_pertinencia'] == 'incluido' and f not in excl) or f in reinc

out = []
for f, x in rows.items():
    if not final_included(f): continue
    id8 = x['id'][:8]
    sg = obj = ss = sf = nota = ''
    origen = ''
    own = x['publicacion_propia_steven'] == 'Sí' or f in ('153', '688')
    if own:
        sg, obj = OWN[f]; origen = 'manual-propia'
    elif f in SS:
        ss = SS[f]; sg = SS_SG[ss]; obj = 'S' if f not in SS_OBJ else SS_OBJ[f]
        if ss == 'u' and f in SG_U_N: sg = 'N'
        if f in SS_OBJ and ss in 'pn': obj = 'S'
        if f in SS_OBJ and ss in 'umd' and obj == 'S': obj = 'S'
        origen = 'manual-steven'
        nota = SS_NOTA.get(f, '')
    elif f in SF:
        sf = SF[f]
        sgs = [p.split(':')[1] for p in sf.split(';')]
        sg = {'p':'P','n':'N','u':'U','d':'D'}[sgs[0]]
        obj = 'F' if sgs[0] in 'pn' else ('I' if x['tipo'] in ('Article', 'Video', 'Post', 'Tweet', 'Reels') and sgs[0] == 'u' else 'F')
        origen = 'manual-figura'
    elif f in CTX_OVERRIDE:
        sg, obj, nota = CTX_OVERRIDE[f]; origen = 'manual-contexto'
    else:
        sg, obj, nota = ctx_rules(x); origen = 'regla'
    # rescatados de la categoria contextual / otros reincluidos
    if f in reinc and origen == 'regla':
        origen = 'regla-reincluido'
    flag = 'veeduria' if f in FLAG_VEEDURIA else ('protesta' if f in FLAG_PROTESTA else '')
    out.append([f, id8, sg, obj, ss, sf, origen, flag, nota])

with open(os.path.join(ROOT, 'data/revision/revision.tsv'), 'w', encoding='utf-8', newline='') as fh:
    w = csv.writer(fh, delimiter='\t', lineterminator='\n')
    w.writerow(['fila', 'id8', 'sg', 'obj', 'ss', 'sf', 'origen', 'flag', 'nota'])
    w.writerows(out)
with open(os.path.join(ROOT, 'data/revision/pertinencia.tsv'), 'w', encoding='utf-8', newline='') as fh:
    w = csv.writer(fh, delimiter='\t', lineterminator='\n')
    w.writerow(['fila', 'id8', 'decision', 'motivo'])
    for f, m in REINCLUIR.items(): w.writerow([f, rows[f]['id'][:8], 'incluir', m])
    for f, m in EXCLUIR.items(): w.writerow([f, rows[f]['id'][:8], 'excluir', m])
print(len(out), 'incluidos finales;', len(reinc), 'reincluidos;', len(excl), 'excluidos')
import collections
print(collections.Counter(o[6] for o in out), collections.Counter(o[7] for o in out))
print(collections.Counter(o[2] for o in out)); print(collections.Counter(o[3] for o in out))
