import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { posix } from 'node:path';

// Render only the checklist syntax used by docs/PLAY.md. Keep links to Google
// usable offline as references and identify repo paths inside the source ZIP.
function escape(text: string) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function inline(text: string) {
  const marker = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`/g;
  let html = '';
  let cursor = 0;
  for (const found of text.matchAll(marker)) {
    html += escape(text.slice(cursor, found.index));
    const [whole, label, href, bold, code] = found;
    if (href) {
      if (href.startsWith('https://')) {
        html +=
          '<a target="_blank" rel="noopener noreferrer" href="' +
          escape(href) +
          '">' +
          escape(label) +
          '</a>';
      } else {
        const file = posix.normalize(posix.join('docs', href));
        assert(!file.startsWith('../') && !file.includes(':'), 'Review local reference ' + href);
        html += escape(label) + ' <code class="path">' + escape(file) + '</code>';
      }
    } else if (bold) html += '<strong>' + escape(bold) + '</strong>';
    else html += '<code>' + escape(code) + '</code>';
    cursor = found.index! + whole.length;
  }
  return html + escape(text.slice(cursor));
}

export function launchChecklist() {
  const markdown = readFileSync('docs/PLAY.md', 'utf8');
  const parts = markdown.trim().split(/^## /m);
  assert.equal(parts.length, 7, 'Review changed Play checklist sections.');
  const [title, status, version] = parts.shift()!.split(/\r?\n/).filter(Boolean);
  assert(title.startsWith('# Flow'));
  const ids = new Set<string>();
  const sections = parts.map((section, i) => {
    const [heading, ...lines] = section.trim().split(/\r?\n/).filter(Boolean);
    const text = heading.replace(/^\d+\. /, '');
    const entries = lines.map((line) => {
      if (!line.startsWith('- [ ] ')) return '<p>' + inline(line.replace(/^- /, '')) + '</p>';
      const id = 'check-' + createHash('sha256').update(line).digest('hex').slice(0, 16);
      assert(!ids.has(id), 'Duplicate Play item');
      ids.add(id);
      return (
        '<label class="entry"><input type="checkbox" id="' +
        id +
        '"><span>' +
        inline(line.slice(6)) +
        '</span></label>'
      );
    });
    return (
      '<section><h2><span class="step">0' +
      (i + 1) +
      '</span>' +
      escape(text) +
      '</h2>' +
      entries.join('\n') +
      '</section>'
    );
  });
  assert(ids.size > 0);
  return readFileSync('scripts/launch.template.html', 'utf8')
    .replace('<!--STATUS-->', () => inline(status))
    .replace('<!--VERSION-->', () => inline(version))
    .replace('<!--SECTIONS-->', () => sections.join('\n'))
    .replace('FLOW_ICON', () => readFileSync('docs/store/icon.png', 'base64'))
    .replace('FLOW_FONT', () =>
      readFileSync(
        'node_modules/@expo-google-fonts/nunito/800ExtraBold/Nunito_800ExtraBold.ttf',
        'base64',
      ),
    );
}
