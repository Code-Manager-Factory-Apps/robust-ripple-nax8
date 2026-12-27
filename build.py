from pathlib import Path

ROOT = Path(__file__).resolve().parent

def bundle():
    shell = (ROOT / 'shell.html').read_text(encoding='utf-8')
    css = (ROOT / 'style.css').read_text(encoding='utf-8') + '\n' + (ROOT / 'features/power/hud.css').read_text(encoding='utf-8')
    js_files = [
        'shared/field.js',
        'features/landscape/paint.js',
        'features/woodland/paint.js',
        'features/citadels/paint.js',
        'features/aim/input.js',
        'features/power/hud.js',
        'main.js',
    ]
    js = '\n'.join((ROOT / path).read_text(encoding='utf-8') for path in js_files)
    template = '''<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<meta name="theme-color" content="#17131b">\n<link rel="icon" href="data:,"/>\n<title>Ember &amp; Powder — Fortress Duel</title>\n<style>\n<!--CSS-->\n</style>\n</head>\n<body>\n<!--SHELL-->\n<script>\n<!--JS-->\n</script>\n</body>\n</html>\n'''
    output = template.replace('<!--CSS-->', css).replace('<!--SHELL-->', shell).replace('<!--JS-->', js)
    (ROOT / 'index.html').write_text(output, encoding='utf-8')

if __name__ == '__main__':
    bundle()
