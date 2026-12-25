import json, pathlib, datetime, sys
from zoneinfo import ZoneInfo
if datetime.datetime.now(ZoneInfo('Europe/Moscow')).date() < datetime.date(2026,12,28): sys.exit('Publication date guard: 28 December 2026')
root=pathlib.Path.cwd()
entry={'id': 'bpla-lnr-itogi-2026', 'type': 'article', 'schemaType': 'Article', 'title': 'БПЛА в ЛНР. Итоги 2026 года', 'seoTitle': 'БПЛА в ЛНР. Итоги 2026 года', 'seoDescription': 'Гражданские последствия атак БПЛА в ЛНР в 2026 году: Старобельск, Юбилейное, Лисичанск, Кременная, транспорт и энергетика.', 'url': '/news/civilian-impact/bpla-lnr-itogi-2026/', 'section': 'civilian-impact', 'datePublished': '2026-12-28', 'dateModified': '2026-12-28', 'status': None, 'excerpt': 'Годовая хроника гражданских последствий: Старобельск, Юбилейное, пассажирский транспорт, жильё, свет и связь.', 'image': '/assets/img/news/civilian-impact/bpla-lnr-2026-11-14/cover-luhansk-bus-truck-1440.webp', 'imageAlt': 'Повреждённый гражданский транспорт в Луганске', 'period': '1 января — 24 декабря 2026 года', 'topics': ['daily', 'infrastructure', 'civilian-impact', 'history'], 'locations': ['ЛНР', 'Кременная'], 'seoKeywords': ['БПЛА в ЛНР 2026', 'Старобельск', 'Юбилейное Луганск', 'гражданские последствия']}
plan={'title': 'БПЛА в ЛНР', 'subtitle': 'Итоги уходящего года', 'id': 'bpla-lnr-itogi-2026'}
p=root/'data/pages.json'; q=root/'editorial/year-review-2026.json'
a=json.loads(p.read_text()); b=json.loads(q.read_text())
if any(x.get('id')==entry['id'] for x in a): sys.exit('Article already registered; inspect manually')
idx=[i for i,x in enumerate(b) if x.get('plannedDate')=='2026-12-28' and 'БПЛА' in x.get('title','')]
if len(idx)!=1: sys.exit('Unexpected series plan; inspect manually')
a.insert(0,entry); b[idx[0]]=plan
for f,v in [(p,a),(q,b)]: f.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
