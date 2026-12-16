// 本地校读词表，人工选取常用词、旧拼写和有限屈折形式。只能给已读到的候选加证据。
// 不生成校文，不联网，不把词表外的词判作错误。长 ſ 只在比较时折叠。
((g)=>{
'use strict';
const set=text=>new Set(text.trim().split(/\s+/u));
const key=t=>t.normalize('NFC').replaceAll('ſ','s').toLowerCase();
const old=set(`sey seyn seyd seyend seyen wäre wärest seiest daß muß mußte mußten müßte müßten läßt thun thut that thaten thue
gethan thätig theil theile theilen theils theilnahme urtheil urtheile urtheilen urtheilt vorurtheil mittheilen mittheilt
mitgetheilt mittheilung beurtheilung thatsache thatsachen eigenthum alterthum christenthum judenthum heidenthum
verhältniß verständniß verhältnisse zeugniß zeugnisse zeugnisses kenntniß erkenntniß bekenntniß ereigniß geheimniß
gleichniß ärgerniß bedürfniß beweisthum bewußtseyn bewußtsein daseyn dasein frey freilich freylich bey beym zwey
drey beyde dadurch deßhalb deßwegen hiemit hieher nöthig nothwendig nothwendigkeit nöthigen werth werthe werthvoll
roth seyenden seyns giebt gieng giengen leiblich fleischgewordene rath räth gehört anfange schlusse ende sinne grunde
antheil anfangs gedächtniß verzeichniß wohlthätig wol nemlich göttlich göttliche lehre lehrer derselbe demselben
dasselbe könnte thätigkeit selbständig object subject objectiv subjectiv idee princip practisch natur cultur charakter
capitel capitels capiteln text kritik verfasser autor person zusammenhang glauben geist wahrheit unmöglich wirklich
eigenthümlich eigenthümlichkeit eigenthümlichen früher frühere willen beweis bewiesen äußerung äußerungen gesetz
bedeutung gedanke gedanken weise entwickelung darstellung religion geschichte ursprung geburt alterthümer`);
const nouns=set(`abend absicht abschnitt abschnitte abschnitten abweichung anfang anlaß anspruch antwort antworten apostel aposteln
apostels arbeit art arten ausdruck auslegung aussage aussagen ausleger ausführung aufgabe auftritt augen augenblick
begriff begriffe begriffen beispiel beispiele bericht berichte berichten berichts berichtes beruf bestimmung beziehung
beziehungen betrachtung bild bilde bilder buch buche bücher büchern beweises beweisen bewegung bruder brüder charakter
christentum darstellung darstellungen denken ding dinge dingen dienst dunkelheit einfluß einheit einleitung einwand
ende engel entscheidung entwicklung erfahrung erfolg erfolge ergebnis erde erklärung erklärungen ereignis erscheinung
erzählung erzählungen evangelist evangelisten evangelium evangeliums evangelien fall falle fälle fällen feind feinde
feinden folge folgen form frage fragen freiheit freund freunde freunden freude frucht fuß gabe gedächtnis gefahr
gegensatz gegensatze gegenstand gegenstande gegenstände gemeinde geschichtschreiber gericht geschichten geschlecht
gesicht gesetz gesetze gesetzen gesetzes gestalt gespräch gespräche gewalt gewissen gewißheit glaube glaubens gleichnis
gleichnisse gott gottes gotte gnade größe grund gründe gründen gutes hand hände handlung haus hause heiland heil
herr herrn herren herz herzen herrlichkeit himmel himmels hoffnung jahr jahre jahren jünger jüngern jüngers junge
jugend könig könige kraft kräfte kultur kunst leben lebens licht lichte liebe lehren lichtes macht mann manne männer
menschen mensch menschheit mitte mittel mutter nacht name namen natur ordnung ort orte pflicht predigt predigten
prophet propheten prüfung punkt punkte quelle quellen recht rede reden reich reiches reiche reihenfolge religion
sache satz sätze schrift schriften schriftsteller schluß schüler schülern seele seite seiten sinn sinnes sohn sohnes
söhne sprache spur staat stadt stelle stellen stimmen stimme stunde tag tages tage tagen tat tatsache tatsachen
taufe täufer täufers teil teile text texte textes tod tode todes umstand umstände unterschied unterschiede vater
vaters vergleich vergleichung verhalten verlegenheit vers verse versen verständnis verbindung volk volke volkes
vorläufer vorläufers vorstellung vorstellungen wahrheit wasser weg wege wegen welt weisheit werk werke werken wesen
wille willen wissen wissenschaft wort worte worten wortes wunder wundern zeit zeiten zeichen zeuge zeugen zeugnis
zweck zweifel zusammenhange zukunft ausgang bedingung bedingungen blut brot erinnerung erlösung erfüllung erklärer
fortgang forschung furcht gebot gebote grundsatz grundsätze grundsätzen inhalt interesse kirche kreis körper leid
leiden lücke meinung nachricht nachrichten not noth personen raum regel schicksal segen stimmung übergang veranlassung
verhältnis verstand wahrnehmung widerspruch wirklichkeit wirkung zahl zustand zusatz zusammenhang`);
const verbs=set(`bin bist ist sind seid sei seien sein war waren ward gewesen wäre wären haben habe hat hast hatte hatten hätten
hätte gehabt werden wirst wird werde würden wurde wurden würde worden können kann kannst konnte konnten könne könnte
könnten wollen will wollte wollten wolle sollen soll sollte sollten solle mögen mag möchte möchten dürfen darf durfte
dürfe müssen muss lassen lasse lässt ließ liess blieb bleibt bleiben blieben antworten antwortet antwortete bedeuten
bedeutet bedarf bedürfen beginnt begann berichtet beschränkt besteht bestand behauptet behaupten bringen bringt
brachte denken denkt dachte dienen dient erscheint erscheinen erschien erklärt erklären erzählen erzählt ergreifen
ergreift erkennen erkennt erkannt erhalten ergibt fragen fragt fragte freuen freut führen führt finden findet fand
gefunden fordern fordert geben gibt gab gegeben gehört gehören gehen geht ging gingen gekommen glauben glaubt geglaubt
halten hält heißt heißen hieß hören hört kennen kennt kommen kommt kam kamen legen legt lesen liest liegt liegen
machen macht machte gemacht meinen meint nehmen nimmt nahm nennen nennt genannt reden redet richtet richten sagt
sagen gesagt sah sehen sieht sehe setzen setzt gesetzt scheinen scheint schrieb schreiben schreibt sprechen spricht
sprach stehen steht stand stellen stellt gestellt suchen sucht tragen trägt treffen trifft tun tut getan verstehen
versteht verstanden voraussetzen wissen weiß wusste wußte zeigen zeigt ziehen zieht annehmen angenommen darstellen
dargestellt auffassen aufgefaßt ansehen angesehen anfangen bedingen bezeichnen bezeichnet bilden bildet brauchen
braucht entstehen entsteht entstanden erinnern erzählte erwarten erwartet fehlen fehlt folgen folgt leben lebt lernen
lehren lehrt gelesen widerlegen gezeigt`);
// 只扩展规则变化的弱动词。相同词形只存一份。
for(const stem of set('schwäch stärk merk bemerk glaub hör frag such erklär zeig bezeichn stell zähl erzähl wünsch leb führ fühl betracht mach mein folg spiel lern lehr versuch verlang untersuch prüf behaupt erwart dien')){
 const e=/[td]$|chn$/u.test(stem)?'e':'';
 for(const suffix of ['en','e',e+'st',e+'t',e+'te',e+'ten',e+'tet'])verbs.add(stem+suffix)
}
const particles=set(`deshalb deswegen daher denn darauf davon dazu dabei dadurch damit dagegen dafür darüber darunter darin hiermit hierauf
hierin hiervon sodann endlich eben erst neuerlich wieder schon noch nun nur nicht nichts mehr zuvor bisher wohl stets immer
niemals nimmer jetzt später vorher damals einst bereits besonders gleich vielmehr sogar zugleich beinahe wirklich
zwar allein auch überhaupt wenigstens freilich allerdings doch aber sonst etwa genug recht selbst sich dass so ja
nein fast ganz jedoch somit sobald solange indem ehe nachdem während bevor seit bis obwohl obgleich wie wenn als
falls unter ob zuerst zunächst zuletzt hier dort da wo wohin warum wer wen wem wessen welcher welche welches welchen
welchem was etwas alles alle allen aller allerhand einige einmal derselbe dieselbe dasselbe denselben demselben
derselben diejenigen derjenige dieser dieses jene jenen solche solcher solches solchen keinem keinen jemand niemand
meinen seinem seinen ihren ihrem ihrer dessen deren ihnen mich dich euch mir dir ihr unser unserer unsrer unseren
eure seine vor nach ohne durch auf über aus hinter zwischen mit für neben gegen vom zum zur bei beim um am ins an
in dem des den ein eines oben unten nämlich verschieden einer eins zwei drei vier fünf sechs sieben acht neun erste
zweiten dritten beide beiden meisten also lange durchaus wörtlich wahrlich bloß dann sehr gewiß weit`);
const adjectives=set(`allgemein alt ander bekannt bestimmt besonder besser bloß deutlich deutsch eigentlich eigen einfach einzig erst
falsch folgend fraglich frei fremd früh früher ganz geistig göttlich gleich groß gut heilig hoch höher klein klar
kurz lang lebendig letzt menschlich möglich natürlich neu nächst offen recht richtig römisch schlecht schön selbstständig
sogenannt später stark verschieden völlig voll wahr weit weiter wesentlich wichtig wirklich zweifach zweit dritt
unmittelbar geschichtlich christlich ursprünglich öffentlich nothwendig nöthig äußer äußerlich inner unabhängig
heutig vorliegend`);
const adjForms=new Set(Array.from(adjectives).flatMap(a=>['','e','en','er','es','em'].map(s=>a+s)));
const determiners=set('der die das den dem des ein eine einer eines einem einen jener jene jenes jenen diesem diese dieser diesen dieses sein seine seiner seinen ihr ihre ihrer ihren unser unsere kein keine keinen aller alle allen');
const prep=set('auf für aus im in mit von vor nach gegen unter ohne an am als beim bei zum zur vom über durch zwischen wegen');
const subjects=set('ich du er sie es man wir ihr wer welcher welche welches das dies niemand jemand jeder');
const pairs=set('so-daß so-dass so-wie wenn-er wenn-sie wenn-es wenn-man als-ob daß-er daß-sie daß-es daß-man daß-der daß-die daß-das nicht-nur sich-zu sich-selbst zu-seyn zu-sein zum-ersten ist-es es-ist es-war es-wird ist-der ist-die ist-das ist-nicht sind-die sind-es sind-nicht haben-sich er-hat er-ist wir-haben kann-man man-kann war-der von-dem von-der von-den an-sich an-dem für-die für-den aus-dem aus-der in-der in-dem mit-dem mit-der auf-die auf-den auf-dem und-der und-die und-das des-herrn zu-dem zu-der der-herr der-mensch der-evangelist der-täufer die-frage die-rede die-geschichte die-wahrheit das-wort die-worte die-welt das-leben nach-dem nach-der hat-sich sich-die sich-der ist-so muß-man');
const cap=t=>/^[A-ZÄÖÜ][a-zäöüß]+$/u.test(t);
function neighbors(text,word){
 // 跳过空格，不能隔着标点或断词符找句法依据。只看同一底稿，不让先改的词给下一词投票。
 const left=text.slice(0,word.start).match(/(?:^|[^\p{L}\p{M}\p{N}])(\p{Script=Latin}+)\s+$/u);
 const right=text.slice(word.end).match(/^\s+(\p{Script=Latin}+)(?![\p{L}\p{M}\p{N}])/u);
 return {left:fold(left?.[1]||''),right:fold(right?.[1]||''),cut:/^[-=¬⸗]/u.test(text.slice(word.end))||/[-=¬⸗]\s*$/u.test(text.slice(0,word.start))}
}
const fold=t=>t.normalize('NFC').replaceAll('ſ','s');
// 句法分组单独记录词类。名词用列举的词形，不用后缀猜性别。复数与单数同形时保留两解。
const genders=new Map(),finite=new Map(),names=new Set(),addForms=new Map();
function addNouns(tag,words){
 for(const w of set(words)){
  genders.set(w,(genders.get(w)||'')+tag);addForms.set(w,'noun')
 }
}
addNouns('m',`anfang anfange anfangs ansatz abschnitt abend abschluß abschluss abstand ablauf abgrund ausgang anlaß anspruch
anblick anfangspunkt einfluß ausdruck ausdrucke ausdrucks autor ausleger augenblick artikel apostel aufenthalt
auftritt bericht berichte berichtes begriff begriffe begriffes befehl besitz beweis beweises brief bruder bund
buchstabe buchstaben charakter chronist diener dichter einwand eintritt einwurf erfolg erfolge ernst evangelist
fall falle falles feind fehler fortgang fortschritt freund friede frieden fürst gedanke gedanken gegensatz
gegenstand geiste geist geistes gelehrte gesichtspunkt glaube glauben glaubens gott gottes götter grund grunde
grundes herr herrn herrscher himmel himmels hinweis inhalt inhalte jünger jüngers jude kampf kampfe kampfes
knabe könig königs körper kreis kreise krieg kriege kranken lehrer lehrers mensch menschen mann manne messias
meister mund muth mut name namen nachweis ort orte ortes patriarch plan pfad prophet propheten punkt punkte
raum raume redner rath rat reichthum schluß schluss schlusse schriftsteller schreiber schüler schriftstellers
schutz sinn sinne sinnes sohn sohnes staat staate stamm stammes stand stande standpunkt standpunkte stoff streit
streite streites tag tage tages teil theil theile text texte textes tod tode todes unterschied unterschiede
ursprung ursprunge vater vaters verfasser verfassers vers verse verstand versuch versuche weg wege wegweiser
wein werth wille willen wirkungskreis wunsch zeuge zeugen zusammenhang zusammenhange zusammenhanges zweck zweifel
zutritt`);
addNouns('f',`absicht abhandlung abschrift antwort arbeit art aufgabe auffassung aussage auslegung ausnahme äußerung aeußerung
autorität bedeutung bemerkung begebenheit bedingung begierde begründung behauptung bekanntschaft bestimmung
betrachtung bewegung beziehung bibel bildung bitte botschaft darstellung dichtung deutung diskussion ehre eigenschaft
einheit einleitung entscheidung entwickelung entwicklung erfahrung erscheinung erklärung erlösung erinnerung
erwartung erzählung folge form forschung frage frau freude freiheit geburt gefahr gemeinde gemeinschaft generation
geschichte gestalt gewißheit gleichheit gnade größe grundlage hälfte hand handlung herrlichkeit hoffnung idee
kirche kraft kritik kunst lage lehre liebe lücke macht masse meinung menschheit mitte möglichkeit mutter nachricht
natur noth ordnung offenbarung person pflicht philosophie predigt prüfung quelle rede regel religion sache
schrift schule seele seite sprache stadt stelle stellung stimme stunde taufe thatsache tatsache that tat theologie
treue tradition überlieferung ueberlieferung übersetzung uebersetzung untersuchung ursache verbindung veranlassung
vergleichung verhandlung verschiedenheit voraussetzung vorstellung wahrheit weise welt wirkung wirklichkeit
wissenschaft zahl zeit zukunft zuversicht`);
addNouns('n',`alter alterthum amt auge beispiel beispiele bild blut brot buch buche buches bewusstsein bewußtsein bewußtseyn
bedürfniß bedürfnis buchstabenbild capitel christenthum christentum dasein daseyn denken ding ende ereigniß
ereignis ergebnis evangelium evangeliums feuer fleisch gebot gericht geheimniß gewissen gesicht gesetz gesetze
gesetzes geschlecht gespräch gespräche gleichniß gleichnis haus hause hauses heil herz herzen interesse jahr
jahre johannesevangelium judenthum kapitel kind leben lebens licht lichte mittel motiv recht reich reiche reiches
schicksal schicksale stück testament theilchen urtheil urteil vaterland verhältniß verhältnis verständniß volk
volke volkes wasser wasserwerk werk werke wesen wissen wort worte wortes wunder zeichen zeugniß zeugnis ziel`);
addNouns('p',`abschnitte antworten arbeiten aufgaben augen apostel aposteln ausleger äußerungen aussagen aussprüchen bedingungen
bemerkungen berichte berichten betrachtungen beweise beziehungen bilder brüder brüdern bücher büchern dinge
dingen ereignisse erzählungen evangelisten evangelien fälle fällen feinde folgen formen fragen freunde freunden
gedanken gegensätze gegenstände geschichten gesetze gesetzen gespräche gleichnisse gründe gründen hände händen
jahre jahren juden jünger jüngern kinder kindern könige königen kräften kräfte länder lehrer lehren leute leuten
männer männern menschen namen personen propheten punkte quellen reden schriftsteller schriften schüler seiten
söhne stellen stunden tage tagen theile theilen thesen umstände umständen völker voraussetzungen vorstellungen
wege werken werke wunder worte wörter worten zeichen zeiten zeugen zeugnisse zustände zusammenhänge`);
for(const w of set(`aaron abraham adam alexandria andreas aristoteles augustin augustus benjamin berlin bethlehem bremen cäsar
david deutschland elias evangelist europa frankreich galiläa griechenland hegel herodes homer isaak israel
jacob jakob johannes johannis jerusalem jesus jesu christus christi christo christum judas judäa juda kant
leipzig luther lucas lukas marcus markus maria matthäus moses mose nazareth paulus pauli petrus plato platon
rom salomo samaria simon sokrates thomas wittenberg zürich`)){
 if(!genders.has(w))names.add(w)
}
function addWords(form,words){for(const w of set(words))if(!addForms.has(w))addForms.set(w,form)}
addWords('historical','abtheilung abtheilungen abschnitte alterthümer alterthümlich amtlich antheil antheile antworten antwortete ausdrucke bedürfnisse beurtheilt beurtheilung bewährte bewährt bewähren blos brod brodes christenthums culturgeschichte daselbst desselben deß deßgleichen demselben dreÿ ehedem eigenthum eigenthums eigenthümer eigenthümlich einfluß entschluß ergebniß ereignisse erzählung ewigkeit erweiset erkenntnisse evangeliengeschichte evangelisch freyheit gemüth gemüthe geschichtschreibung gesetze gesetzgebung giebt gienge gränze gränzen größe hülfe hülfen hülflos hingegen irrthum irrthümer jüngern kenntnisse königthum leibhaftig lehrthätigkeit litteratur maaß maß maßstab menschenleben mittheilungen müßte noth nothwendig offenbarte original urkunde urkunden quellenkritik räthsel rechtfertigung reichthum sage schluß schreibart schritt schulde selbstbewußtseyn sowohl statt stattfindet standpunct urtheile urtheils ursprünglich ursprunge verfährt verhältnisse vermuthung vers versuche versuch versichert vertheidigung vorurtheile wahrhaftig wahrlich wiewohl wohlthaten wunderthat zeitgenossen zeugnisse zusammenhange zweifelsohne aecht aechte aehnlich aelter aeltesten aeußerlich äußerlich öfters öffnet ueber über ueberall ueberhaupt übereinstimmung uebereinstimmung uebrig übrigens uebrigens ueberzeugung überzeugung ueberschrift ueberlieferungen seyest seiest wäre wären wüßte wüsste sollt sollte giebt gibt that gethan');
addWords('function',`am ans aufs beim durchs fürs hinterm übers überm unterm ums vorm zum zur gegenüber wider wegen innerhalb außerhalb
trotz während zufolge seitdem indem wenngleich sobald sondern doch vielmehr abermals einmal selten stets ebenso
dieses jener irgend deren derer darin dessen desselben dadurch dagegen darauf dahinter dahin damit darnach
daraus darüber darum davor dazu dazwischen allerdings nunmehr zumal gerade jedenfalls gleichfalls indeß indessen
namentlich nun zwar anders theils theilweise wenigstens eigentlich schlechterdings ebensowenig überall fast
allein schlechthin jemals niemals besonders wohl bekanntlich nämlich gleichsam ja nein sonst außerdem zuerst
zugleich auch sogar bereits noch ganz kaum also sogleich endlich weit erstens zweitens drittens je jeder jedes
jeden jede jedem jegliche welche welchen derselben aller demselben anderm anderer anderes andern etwas niemanden
kein keine keinen keinem keines keiner keinerlei jedermann jedermanns jemandem ihm ihr dir uns euch sie ihnen sich wer was wessen wo womit wodurch woher
wohin worauf worin worüber daß dass weil obgleich nachdem bis allemal nur nirgends hierzu hiezu insoweit sofern
warum wie weder drum jeher andererseits mehr immer können müsse sollte habe seyn bey diesem diese`);
for(const root of set(`absichtlich ähnlich ähnlichst andersartig anfänglich anschaulich apostolisch bestimmt besonder besser biblisch
bisherig bloß bewußt deutlich deutsch dunkel eigenthümlich einzeln einzig entscheidend ernst evangelisch evident
einfach endlich erforderlich allgemein äußerlich früher falsch fein fest fremd frei früh fraglich geistig gemeinsam
genau gegenwärtig gewöhnlich geschichtlich gerade gewiß gleich gültig groß gut göttlich griechisch heilig hell
hellenisch heutig historisch innerlich innig jüdisch jünger katholisch klar klein kurz lang leicht lebendig
leiblich letzt möglich menschlich merklich merkwürdig mittelbar mündlich natürlich negativ neu nothwendig notwendig
nöthig nötig öffentlich persönlich positiv praktisch philosophisch prophetisch religiös richtig römisch schriftlich
schwach schwierig schön selbstständig selbständig sämmtlich sicher sittlich sogenannt völlig vollkommen verschieden
vollständig wahr wahrhaft wesentlich wichtig wirklich zeitlich zufällig spät stark bedeutend ganz unbestimmt
unklar unverändert widersprechend wahrscheinlich weltlich zahlreich unmittelbar unabhängig ursprünglich verwandt
vorhergehend vorherig christlich übrig heidnisch gleichartig sorgfältig anerkannt bekannt vereinigt angeblich
eigentlich eigen verschlossen höher vernünftig kritisch geistlich`)){
 for(const suffix of ['','e','en','er','es','em'])if(!addForms.has(root+suffix))addForms.set(root+suffix,'adjective')
}
addWords('verb',`anfangen anfing angefangen anteil nehmen heißen hieß hießen gehabt geschah geschehen geschieht gefunden finden
findet sah sahen gesehen stehen standen verstanden verstehen sieht schauen folgen giebt gaben gab geben nehme
nahm nahmen genommen trug tragen lassen läßt ließ ließen haben hatten lesen liest las gelesen gesprochen spricht
sprachen sprechen kennt kannte erkennen erkannte erkannt stellen stellte kommen kamen kämen kam kommt gekommen
bleibt blieben geblieben beginnen beginnt begann begonnen fragen fragt fragten denken dachte meinen gelten
gilt galt geschlagen führen geführt gedacht geboren ausgehen hervorgehen hervortritt sehen wählen bestehen
bestand entstanden ansehen ansieht ansah erzählen erzählt gezeigt erhellt empfangen empfängt nennen genannt
beweisen bewiesen schließen schließt entscheiden entschieden stattfindet erhält auftritt eintritt erklärt sagt
lehren lehret lernte wissen wollte gemacht ziehen zieht traf treffen trifft gegeben beschrieben schreiben geschrieben
geschriebene geworden gehört legte liegen lag tritt getreten bleiben stand gingen ging gehen folgt gesandt
sagte brachten gehalten hielt wollen aufgefaßt betrachten begreifen erklären suchen bilden`);
for(const stem of set(`acht änder antwort arbeit bau bedank bedeut begrüß behaupt bekenn bekehr bemerk bestimm bestreit betracht beweg
bewirk bild brauch dank deut dien droh drück durchführ einführ erklär erlaub erlös erinner erweck erzähl fehl
feier forder forsch frag freu führ fühl glaub gründ handel hoff hör kauf leugn lehr lern lieb lob mach mein
nenn öffn prüf rechn red rett sag schau schein schenk schick setz spiel stell stärk such tauf theil trenn untersuch
verlang veröffentlich versuch vermehr vernein versicher vertheidig verwandel wandel wart wohn zeig zähl zweifel`)){
 if(/(änder|bekenn|bestreit|erinner|handel|nenn|schein|verwandel|wandel|zweifel)$/.test(stem))continue;
 const e=/[td]$|chn$|ffn$/.test(stem)?'e':'';
 for(const suffix of ['en','e',e+'t',e+'te',e+'ten',e+'tet'])if(!addForms.has(stem+suffix))addForms.set(stem+suffix,'verb')
}
function number(mark,words){for(const w of set(words))finite.set(w,mark)}
number('s',`ist war hat hatte wird wurde ward wäre sei sey muß soll kann will darf mag könne müsse sollte möchte würde
sprach spricht sagt sagte schreibt schrieb sieht sah weiß glaubt glaubte steht stand findet kommt kam nennt
fragt fragte läßt blieb bleibt giebt gibt liegt meinte meint heißt zeigt folgt scheint erklärt besteht gehört
erzählt mußte konnte dürfte antwortet`);
number('p',`sind waren haben hatten werden wurden wären seien seyen wollen dürfen mögen können müssen sollen möchten würden
sprachen sprechen sagen sagten schreiben schrieben sahen sehen wissen glauben stehen standen finden kommen
kamen nennen fragen fragten lassen blieben bleiben geben liegen meinten meinen heißen zeigen folgen scheinen
erklären bestehen gehören erzählen mußten konnten antworten`);
// 限定词的屈折与同形代词单列，避免只收录了相似形容词。
for(const stem of ['mein','dein','sein','ihr','unser','eur','ein','kein','solch','manch','welch','dies','jed','jen']){
 for(const end of ['e','es','er','en','em']){
  const f=stem+end;
  if(!addForms.has(f))addForms.set(f,'function')
 }
}
addWords('function','meines deines ihres unsers unsre unsrem unsren unsrer unsres ihresgleichen desselben derselben demselben denselben solches beider beides beiden beidem keiner keines niemandes jemandes jedem jeglichen einerseits andrerseits ferner immerfort ebensosehr derjenige diejenige dasjenige dasselbe dasselbige daselbst');
const formsForCount=new Set([...old,...nouns,...verbs,...particles,...adjForms,...determiners,...prep,...subjects]);
const union=new Set([...formsForCount,...addForms.keys(),...names,...finite.keys()]);
const sizes=Object.freeze({core:formsForCount.size,expanded:union.size});
function nounTags(word){return cap(word)?genders.get(key(word))||'':''}
function verbNumber(word){return finite.get(key(word))||''}
function isName(word){return cap(word)&&names.has(key(word))}
function describe(word,near,common,expanded=true){
 const w=key(word),l=key(near.left||''),r=key(near.right||'');
 let form='';
 if(cap(word)&&nouns.has(w))form='noun';
 else if(old.has(w))form='historical';
 else if(verbs.has(w))form='verb';
 else if(particles.has(w)||common)form='function';
 else if(!cap(word)&&adjForms.has(w))form='adjective';
 if(expanded&&!form){
  const extra=addForms.get(w);
  if(isName(word)||cap(word)&&extra==='noun')form='noun';
  else if(extra&&extra!=='noun'&&(extra!=='adjective'||!cap(word)))form=extra;
  else if(finite.has(w))form='verb';
 }
 let context='';
 if(form&&!near.cut){
  if(pairs.has(l+'-'+w)||pairs.has(w+'-'+r))context='pair';
  else if(cap(word)&&(form==='noun'||form==='historical')&&(determiners.has(l)||prep.has(l)))context='noun';
  else if(determiners.has(w)&&cap(near.right))context='article';
  else if(form==='adjective'&&(determiners.has(l)||cap(near.right)))context='modifier';
  else if((form==='verb'||form==='historical')&&(subjects.has(l)||subjects.has(r)||l==='zu'||l==='und'||l==='nicht'))context='verb';
  else if((w==='sich'||w==='selbst')&&(verbs.has(l)||verbs.has(r)||subjects.has(l)||prep.has(l)))context='pronoun';
  else if(prep.has(w)&&(determiners.has(r)||cap(near.right)))context='preposition';
  else if(w==='so'&&(particles.has(l)||verbs.has(r)||adjForms.has(r)||subjects.has(r)))context='particle';
 }
 return {form,context}
}
g.GermanForms=Object.freeze({neighbors,describe,nounTags,verbNumber,isName,sizes});
})(globalThis);