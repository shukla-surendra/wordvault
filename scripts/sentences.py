"""Cleans example sentences and checks that they use the word."""
import re

STOP=set('the a an to of in on is it and or something someone somebody one ones your be for with out up sb sth at as by my his her their its this that from into over off down you we i me not do'.split())
IRREG={'take':'took taken','give':'gave given','go':'went gone goes','come':'came','get':'got gotten','make':'made','break':'broke broken','bring':'brought','run':'ran','find':'found','fall':'fell fallen','put':'put','set':'set','keep':'kept','leave':'left','lay':'laid','lie':'lay lain','think':'thought','stand':'stood','hold':'held','draw':'drew drawn','drive':'drove driven','speak':'spoke spoken','write':'wrote written','sell':'sold','tell':'told','catch':'caught','buy':'bought','feel':'felt','grow':'grew grown','throw':'threw thrown','wear':'wore worn','see':'saw seen','be':'is am are was were been being','have':'has had','do':'did done does','say':'said','pay':'paid','eat':'ate eaten','begin':'began begun','drift':'drifted','stick':'stuck','spin':'spun','dig':'dug','hang':'hung','swing':'swung','sit':'sat','win':'won','lose':'lost','meet':'met','send':'sent','spend':'spent','build':'built','lend':'lent','bend':'bent','shed':'shed','bite':'bit bitten','hide':'hid hidden','rise':'rose risen','shoot':'shot','sleep':'slept','weep':'wept','flee':'fled','freeze':'froze frozen','choose':'chose chosen','ride':'rode ridden','shake':'shook shaken','wake':'woke woken','blow':'blew blown','fly':'flew flown','swear':'swore sworn','tear':'tore torn','bear':'bore borne','strive':'strove','slide':'slid','sweep':'swept','mean':'meant','light':'lit','seek':'sought','teach':'taught','fight':'fought','understand':'understood','lead':'led','read':'read','stride':'strode'}
def toks(s): return re.findall(r"[a-z]+",s.lower().replace('’',"'"))
def uses(term,ex):
    base=[t for t in toks(re.sub(r'\([^)]*\)','',term)) if t not in STOP and len(t)>1]
    if not base: return True
    e=toks(ex); joined=' '.join(e)
    for t in base:
        stem=t[:max(3,len(t)-3)] if len(t)>4 else t[:3]
        if any(x.startswith(stem) for x in e): return True
        if any(f in e for f in IRREG.get(t,'').split()): return True
    return False


NOTE = re.compile(r'[\u0900-\u097F]|\s=\s|=\s*["“]|→|\||^\W*(meaning|example|usage|synonym|note|related|pronunciation|noun|verb|adjective)\b\s*[:\-(]|\b(phrase|idiom|expression|word) (is|means|refers)\b|^\W*(used|literal|figurative)\b.*[:—]', re.I)


def polish(sentence: str) -> str:
    """A readable sentence, or '' if it is note text or a scrap."""
    s = sentence.strip()
    # 'The sentence.” (commentary about it)' -> 'The sentence.'
    m = re.match(r'^(.{12,}?[.?!])["”]\s*[(\-–—].*$', s)
    if m:
        s = m.group(1)
    s = s.strip(' ,;:')
    if s.count('"') == 1:
        s = s.replace('"', '')
    if s.count('“') != s.count('”'):
        s = s.replace('“', '').replace('”', '')
    s = s.strip(' ,;:')
    words = s.split()
    if len(words) < 3 or len(s) > 190 or NOTE.search(s):
        return ''
    # "a plausible liar": a dictionary phrase, not a sentence
    if re.match(r'^(a|an|the) ', s) and len(words) <= 6:
        return ''
    s = s[0].upper() + s[1:]
    if not re.search(r'[.?!…]["”’\')]*$', s):
        s += '.'
    return s
