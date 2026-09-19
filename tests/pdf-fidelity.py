"""Optional deep PDF checks: pip install pymupdf; run after npm test."""
import pymupdf as pdf
import re
import json
results = {}
for name in ['long', 'two-column', 'landscape-columns', 'fidelity', 'pagebreak']:
    doc = pdf.open('tests/' + name + '.pdf')
    text = '\n'.join(page.get_text() for page in doc)
    results[name] = {'pages': len(doc), 'size': [doc[0].rect.width, doc[0].rect.height]}
    if name == 'long':
        assert all(re.search(r'Section\s+' + str(i) + r'\b', text) for i in range(1, 71))
        assert text.count('This code is preserved') == 490
        assert text.count('Data one') == 420
        results[name].update(headings=70, codeLines=490, tableRows=420)
    if name in ['two-column', 'landscape-columns']:
        assert all(re.search(r'Entry-' + str(i) + r':', text) and f'token{i}' in text and re.search(r'Row-' + str(i) + r'\b', text) for i in range(1, 17))
        assert 'नमस्ते' in text and 'The final footnote is still here.' in text
        results[name].update(entries=16, codeSnippets=16, tableRows=16, hindi=True, footnote=True)
    if name == 'pagebreak':
        first = re.sub(r'\s+', ' ', doc[0].get_text())
        second = re.sub(r'\s+', ' ', doc[1].get_text())
        assert len(doc) >= 2 and 'First page' in first and 'New page sentinel' not in first and 'New page sentinel' in second
        assert any(page.get_images() for page in doc)
        assert 'Collapsed detail preserved.' in re.sub(r'\s+', ' ', text)
        results[name].update(manualPageBreak=True, embeddedImage=True, expandedDetails=True)
    print('PASS PDF content inspection', name, results[name])
with open('tests/pdf-fidelity-results.json', 'w') as output:
    json.dump(results, output, indent=2)
