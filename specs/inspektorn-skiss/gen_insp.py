#!/usr/bin/env python3
"""Bygger tre artboards (A, B, C) för inspektorn ur delade delar."""
import os, sys, json

OUT = sys.argv[1]

EYE = '<svg width="{s}" height="{s}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8s-2.5 4.5-6.5 4.5S1.5 8 1.5 8z"></path><circle cx="8" cy="8" r="2"></circle></svg>'
EYEOFF = '<svg width="{s}" height="{s}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8s-2.5 4.5-6.5 4.5S1.5 8 1.5 8z"></path><circle cx="8" cy="8" r="2"></circle><path d="M2.5 2.5l11 11"></path></svg>'
BRUSH = '<svg width="{s}" height="{s}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.5 2l3.5 3.5-6 6L4.5 8z"></path><path d="M4.5 8.5c-2 0-2.5 2-3 5 3-.5 5-1 5-3"></path></svg>'
PLUS = '<svg width="{s}" height="{s}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M8 3v10M3 8h10"></path></svg>'
CHECK = '<svg width="{s}" height="{s}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"></path></svg>'
CLOSE = '<svg width="{s}" height="{s}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"></path></svg>'
FILTER = '<svg width="{s}" height="{s}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3h12l-4.6 5.4V13l-2.8-1.4V8.400z"></path></svg>'
PALETTE = '<svg width="{s}" height="{s}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 1.800a6.200 6.200 0 1 0 0 12.400c1 0 1.400-.6 1.400-1.300 0-.9-.7-1.200-.7-2 0-.7.6-1.200 1.400-1.200h1.500a2.600 2.600 0 0 0 2.600-2.600C14.200 4.200 11.400 1.800 8 1.800z"></path><circle cx="5" cy="7.200" r=".9" fill="currentColor" stroke="none"></circle><circle cx="7.200" cy="4.600" r=".9" fill="currentColor" stroke="none"></circle><circle cx="10.300" cy="5.200" r=".9" fill="currentColor" stroke="none"></circle></svg>'
def ic(t, s=16): return t.replace('{s}', str(s))

CSS = """
body{margin:0}
a{color:#5a6a0c}a:hover{color:#354007}
button{font-family:'Inter Tight',system-ui,sans-serif}
.mono{font-family:'JetBrains Mono',ui-monospace,monospace}
.tb{font-size:13px;font-weight:500;background:transparent;color:#18181b;border:0;border-radius:4px;height:30px;padding:0 10px;cursor:pointer;white-space:nowrap}
.tb:hover{background:#e6e6e0}
.td{box-sizing:border-box;border-bottom:1px solid #e3e3dd;padding:0 12px;font-size:12px;color:#3e3e46;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.th{box-sizing:border-box;padding:0 12px;height:40px;text-align:left;font-size:14px;font-weight:700;color:#18181b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:inset 0 -1px 0 #18181b;cursor:pointer}
.grp{display:flex;justify-content:space-between;align-items:baseline;font-size:12px;font-weight:600;color:#18181b;margin-top:6px}
.n{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:11px;font-weight:400;color:#5c5c64}
.tile{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;flex:1 1 0;min-width:0;height:64px;border:1px solid #c6c6c0;border-radius:6px;background:#fafaf7;color:#18181b;font-size:11px;font-weight:500;cursor:pointer;padding:0}
.tile:hover{background:#e6e6e0}
.chip{display:inline-flex;align-items:center;gap:5px;height:30px;padding:0 11px 0 9px;border:1px solid #c6c6c0;border-radius:15px;background:#fafaf7;color:#18181b;font-size:12px;font-weight:500;cursor:pointer;white-space:nowrap}
.chip:hover{background:#e6e6e0}
.big{display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;height:46px;border:1px solid #c6c6c0;border-radius:6px;background:#fafaf7;color:#18181b;font-size:13px;font-weight:500;padding:0 12px;cursor:pointer;text-align:left}
.big:hover{background:#e6e6e0}
.sub{color:#5c5c64;font-weight:400;margin-left:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:150px}
.tab{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;flex:1 1 0;height:62px;border:1px solid #c6c6c0;background:#fafaf7;color:#3e3e46;font-size:13px;font-weight:600;cursor:pointer}
.tab:hover{background:#e6e6e0}
.fb{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 10px;border:0;border-radius:5px;background:transparent;color:#fafaf7;font-size:12px;font-weight:500;cursor:pointer;white-space:nowrap}
.fb:hover{background:#3a3a40}
.dock{display:inline-flex;align-items:center;gap:8px;height:44px;padding:0 18px;border:0;border-radius:22px;background:transparent;color:#fafaf7;font-size:14px;font-weight:600;cursor:pointer}
.dock:hover{background:#3a3a40}
.pop{background:#f6f6f1;border:1px solid #c6c6c0;border-radius:8px;box-shadow:0 10px 28px rgba(24,24,27,.18);padding:14px 16px 16px;display:flex;flex-direction:column;gap:8px;box-sizing:border-box}
.link{border:0;background:transparent;color:#5a6a0c;font-size:12px;font-weight:600;cursor:pointer;padding:4px 0}
.link:hover{color:#354007;text-decoration:underline}
.x{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border:0;border-radius:4px;background:transparent;color:#5c5c64;cursor:pointer}
.x:hover{background:#e6e6e0}
.crumb{border:0;background:transparent;color:#5c5c64;font-size:12px;font-weight:500;padding:2px 3px;border-radius:3px;cursor:pointer;white-space:nowrap}
.crumb:hover{background:#e6e6e0;color:#18181b}
.srch{display:flex;align-items:center;gap:8px;height:34px;padding:0 10px;border:1px solid #c6c6c0;border-radius:6px;background:#ffffff;color:#5c5c64}
.srch input{flex:1 1 auto;min-width:0;border:0;outline:0;background:transparent;font-family:'Inter Tight',system-ui,sans-serif;font-size:13px;color:#18181b}
.hit{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:38px;border:0;border-bottom:1px solid #e3e3dd;background:transparent;color:#18181b;font-size:13px;padding:6px 4px;cursor:pointer;text-align:left}
.hit:hover{background:#ecefdc}
.seg{display:flex;border:1px solid #c6c6c0;border-radius:6px;overflow:hidden}
.seg button{flex:1 1 0;height:32px;border:0;background:#fafaf7;color:#3e3e46;font-size:12px;font-weight:500;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 8px}
.seg button+button{border-left:1px solid #c6c6c0}
.inh{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;color:#3e3e46;background:#fff7e0;border:1px solid #ecd9a0;border-radius:6px;padding:6px 8px}
.mi{display:flex;align-items:center;gap:10px;width:100%;height:34px;border:0;background:transparent;color:#18181b;font-size:13px;padding:0 10px;cursor:pointer;text-align:left;border-radius:4px}
.mi:hover{background:#ecefdc}
.tr{display:flex;align-items:center;gap:6px;width:100%;min-height:30px;border:0;background:transparent;color:#18181b;font-size:13px;padding:0 6px;cursor:pointer;text-align:left;border-radius:4px}
.tr:hover{background:#ecefdc}
.tw{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border:0;background:transparent;color:#5c5c64;cursor:pointer;padding:0;border-radius:3px;font-size:10px}
.tw:hover{background:#dcdcd6}

"""

TOP = """
<div style="height: 52px; flex: 0 0 auto; display: flex; align-items: center; gap: 12px; padding: 0 16px; border-bottom: 1px solid #dcdcd6; background: #f1f1ec">
<div style="font-size: 15px; font-weight: 600">Katalog</div>
<div style="color: #5c5c64">/</div>
<div style="font-size: 15px">Sandqvist Catalog</div>
<div style="flex: 1 1 auto"></div>
<button class="tb" style="border: 1px solid #c6c6c0">Granska</button>
<button class="tb" style="background: #5a6a0c; color: #fafaf7">Exportera</button>
</div>
<div style="height: 40px; flex: 0 0 auto; display: flex; align-items: center; gap: 4px; padding: 0 16px; border-bottom: 1px solid #dcdcd6; background: #f6f6f1">
<button class="tb">+ Lägg till</button>
<button class="tb" title="Ångra (⌘Z)" onClick="{{ undo }}">↶ Ångra</button>
<div style="flex: 1 1 auto"></div>
<button class="tb">100 %</button>
</div>
"""

BOX = '<span style="{{ %s }}">' + ic(CHECK, 12).replace('stroke="currentColor"', 'stroke="#ffffff"') + '</span>'

TABLE = """
<sc-if value="{{ showHead }}" hint-placeholder-val="{{ true }}">
<div style="display: flex; justify-content: space-between; align-items: center; height: 30px; margin-bottom: 16px">
<div style="font-size: 22px; font-weight: 700">S</div>
<div style="font-size: 11px; color: #8a8a90">sandqvist.com</div>
</div>
</sc-if>
<sc-if value="{{ isGrid }}" hint-placeholder-val="{{ false }}">
<div style="{{ gridSt }}">
<sc-for list="{{ cards }}" as="cd" hint-placeholder-count="8">
<div style="{{ cd.st }}" onClick="{{ cd.pick }}">
<sc-if value="{{ cd.hasImg }}" hint-placeholder-val="{{ true }}">
<div style="{{ cd.imgSt }}">{{ cd.v }}</div>
</sc-if>
<sc-for list="{{ cd.lines }}" as="ln" hint-placeholder-count="2">
<div style="{{ ln.st }}">{{ ln.v }}</div>
</sc-for>
</div>
</sc-for>
</div>
</sc-if>
<sc-if value="{{ isTable }}" hint-placeholder-val="{{ true }}">
<table style="{{ tableSt }}">
<thead>
<tr>
<sc-for list="{{ cols }}" as="c" hint-placeholder-count="5">
<th class="th" style="{{ c.hs }}" onClick="{{ c.pick }}">
<sc-if value="{{ c.box }}" hint-placeholder-val="{{ false }}">
<span style="display: inline-flex; align-items: center; gap: 6px">""" + (BOX % 'c.boxSt') + """<span>{{ c.name }}</span></span>
</sc-if>
<sc-if value="{{ c.plain }}" hint-placeholder-val="{{ true }}">
<span>{{ c.name }}</span>
</sc-if>
</th>
</sc-for>
</tr>
</thead>
<tbody>
<sc-for list="{{ rows }}" as="r" hint-placeholder-count="8">
<tr>
<sc-for list="{{ r.cells }}" as="cell" hint-placeholder-count="5">
<td class="td" style="{{ cell.st }}" onClick="{{ cell.pick }}" onContextMenu="{{ cell.ctx }}">
<sc-if value="{{ cell.isBox }}" hint-placeholder-val="{{ false }}">
""" + (BOX % 'cell.boxSt') + """
</sc-if>
<sc-if value="{{ cell.isImg }}" hint-placeholder-val="{{ false }}">
<div style="{{ cell.imgSt }}">{{ cell.v }}</div>
</sc-if>
<sc-if value="{{ cell.isText }}" hint-placeholder-val="{{ true }}">
<span style="{{ cell.ts }}">{{ cell.v }}</span>
</sc-if>
</td>
</sc-for>
</tr>
</sc-for>
</tbody>
</table>
</sc-if>
<sc-if value="{{ showNum }}" hint-placeholder-val="{{ false }}">
<div class="mono" style="text-align: center; font-size: 10px; color: #8a8a90; margin-top: 18px">1</div>
</sc-if>
"""

TOAST = """
<sc-if value="{{ toast }}" hint-placeholder-val="{{ false }}">
<div style="position: absolute; left: 50%; top: 14px; transform: translateX(-50%); z-index: 9; display: flex; align-items: center; gap: 16px; background: #18181b; color: #fafaf7; border-radius: 6px; padding: 8px 16px; font-size: 13px; white-space: nowrap" onClick="{{ stop }}">
<span>{{ toastText }}</span>
<button class="link" style="color: #d6e48a" onClick="{{ undo }}">Ångra</button>
</div>
</sc-if>
"""

def tile(key, inner, label):
    return '<button class="tile" style="{{ t.%s.st }}" onClick="{{ t.%s.pick }}">%s%s</button>' % (key, key, inner, label)

def lines(n):
    return '<span style="width: 28px; height: 22px; display: flex; flex-direction: column; justify-content: space-between">' + ''.join('<span style="height: 2px; background: #18181b; display: block"></span>' for _ in range(n)) + '</span>'

def rect(w, h):
    return '<span style="width: %dpx; height: %dpx; border: 1.5px solid #18181b; border-radius: 2px; display: block; box-sizing: border-box"></span>' % (w, h)

LOOK_ROOT = """
<div class="grp" style="margin-top: 0"><span>Ton</span><span class="n">Mall: Tokyo Precision</span></div>
<div style="display: flex; gap: 8px">
""" + tile('toneLight', '<span style="width: 44px; height: 22px; border-radius: 3px; background: #ffffff; border: 1px solid #c6c6c0; display: block; box-sizing: border-box"></span>', 'Ljus') + tile('toneDark', '<span style="width: 44px; height: 22px; border-radius: 3px; background: #18181b; display: block"></span>', 'Mörk') + """
</div>
<div class="grp"><span>Typsnitt</span></div>
<div style="display: flex; gap: 8px">
""" + tile('fontSerif', '<span style="font-family: Georgia, serif; font-size: 20px; line-height: 22px">Aa</span>', 'Klassisk') + tile('fontSans', '<span style="font-size: 20px; line-height: 22px">Aa</span>', 'Ren') + tile('fontMono', '<span class="mono" style="font-size: 18px; line-height: 22px">Aa</span>', 'Teknisk') + """
</div>
<div class="grp"><span>Luft mellan raderna</span></div>
<div style="display: flex; gap: 8px">
""" + tile('densAiry', lines(2), 'Luftig') + tile('densNormal', lines(3), 'Lagom') + tile('densTight', lines(5), 'Tät') + """
</div>
"""

LOOK_SEL = """
<sc-if value="{{ selIsImg }}" hint-placeholder-val="{{ false }}">
<div class="grp" style="margin-top: 0"><span>Bildens form</span></div>
<div style="display: flex; gap: 8px">
""" + tile('shape11', rect(22, 22), 'Kvadrat') + tile('shape34', rect(17, 22), 'Stående') + tile('shape43', rect(24, 18), 'Liggande') + """
</div>
<div class="grp"><span>Bildens storlek</span></div>
<div style="display: flex; gap: 8px">
""" + tile('isS', rect(12, 12), 'Liten') + tile('isM', rect(17, 17), 'Mellan') + tile('isL', rect(22, 22), 'Stor') + """
</div>
</sc-if>
<sc-if value="{{ selIsText }}" hint-placeholder-val="{{ true }}">
<div class="grp" style="margin-top: 0"><span>Textens storlek</span></div>
<div style="display: flex; gap: 8px">
""" + tile('tsS', '<span style="font-size: 12px; line-height: 22px">A</span>', 'Liten') + tile('tsM', '<span style="font-size: 16px; line-height: 22px">A</span>', 'Mellan') + tile('tsL', '<span style="font-size: 21px; line-height: 22px">A</span>', 'Stor') + """
</div>
<div class="grp"><span>Tjocklek</span></div>
<div style="display: flex; gap: 8px">
""" + tile('wN', '<span style="font-size: 18px; line-height: 22px; font-weight: 400">Aa</span>', 'Normal') + tile('wB', '<span style="font-size: 18px; line-height: 22px; font-weight: 700">Aa</span>', 'Fet') + """
</div>
</sc-if>
<div style="font-size: 12px; color: #5c5c64; margin-top: 2px">{{ scopeLine }}</div>
"""

CHIPS_INFO = """
<div style="display: flex; flex-wrap: wrap; gap: 6px">
<sc-for list="{{ infoChips }}" as="ch" hint-placeholder-count="10">
<button class="chip" style="{{ ch.st }}" onClick="{{ ch.toggle }}">
<sc-if value="{{ ch.on }}" hint-placeholder-val="{{ true }}">""" + ic(CHECK, 12) + """</sc-if>
<sc-if value="{{ ch.off }}" hint-placeholder-val="{{ false }}">""" + ic(PLUS, 12) + """</sc-if>
<span>{{ ch.name }}</span>
</button>
</sc-for>
</div>
"""

CHIPS_CAT = """
<div style="display: flex; flex-wrap: wrap; gap: 6px">
<sc-for list="{{ catChips }}" as="ch" hint-placeholder-count="3">
<button class="chip" style="{{ ch.st }}" onClick="{{ ch.toggle }}">
<sc-if value="{{ ch.on }}" hint-placeholder-val="{{ true }}">""" + ic(CHECK, 12) + """</sc-if>
<sc-if value="{{ ch.off }}" hint-placeholder-val="{{ false }}">""" + ic(PLUS, 12) + """</sc-if>
<span>{{ ch.label }}</span>
</button>
</sc-for>
</div>
"""

VAD_ROOT = """
<div class="grp" style="margin-top: 0"><span>Uppgifter</span><span class="n">{{ infoCount }}</span></div>
""" + CHIPS_INFO + """
<div class="grp"><span>Produkter</span><span class="n">{{ prodCount }}</span></div>
""" + CHIPS_CAT + """
<sc-if value="{{ anySelProducts }}" hint-placeholder-val="{{ false }}">
<div style="display: flex; flex-wrap: wrap; gap: 6px; padding: 8px 0 2px 10px; border-left: 2px solid #18181b">
<sc-for list="{{ selProducts }}" as="ch" hint-placeholder-count="4">
<button class="chip" style="{{ ch.st }}" onClick="{{ ch.toggle }}">
<sc-if value="{{ ch.on }}" hint-placeholder-val="{{ true }}">""" + ic(CHECK, 12) + """</sc-if>
<sc-if value="{{ ch.off }}" hint-placeholder-val="{{ false }}">""" + ic(PLUS, 12) + """</sc-if>
<span>{{ ch.name }}</span>
</button>
</sc-for>
</div>
</sc-if>
<sc-if value="{{ anyHiddenRows }}" hint-placeholder-val="{{ false }}">
<div style="display: flex; flex-wrap: wrap; gap: 6px">
<sc-for list="{{ hiddenRows }}" as="h" hint-placeholder-count="1">
<button class="chip" style="border-style: dashed; color: #5c5c64" title="Visa produkten igen" onClick="{{ h.show }}">""" + ic(PLUS, 12) + """<span>{{ h.name }}</span></button>
</sc-for>
</div>
</sc-if>
"""

HIDE_BTNS = """
<button class="big" onClick="{{ hideCol }}">""" + ic(EYEOFF) + """<span>Dölj kolumnen</span><span class="sub">{{ colName }}</span></button>
<button class="big" onClick="{{ hideRow }}">""" + ic(EYEOFF) + """<span>Dölj produkten</span><span class="sub">{{ rowName }}</span></button>
"""

ADD_CHIPS = """
<div style="display: flex; flex-wrap: wrap; gap: 6px">
<sc-for list="{{ addChips }}" as="h" hint-placeholder-count="5">
<button class="chip" style="border-style: dashed" onClick="{{ h.add }}">""" + ic(PLUS, 12) + """<span>{{ h.name }}</span></button>
</sc-for>
</div>
"""

VAD_SEL = HIDE_BTNS + """
<sc-if value="{{ anyAdd }}" hint-placeholder-val="{{ true }}">
<div class="grp"><span>Visa mer bredvid</span></div>
""" + ADD_CHIPS + """
</sc-if>
"""

SEL_HEAD = """
<div style="display: flex; align-items: center; gap: 8px; padding: 14px 12px 12px 20px; border-bottom: 1px solid #dcdcd6">
<div style="flex: 1 1 auto; min-width: 0">
<div style="font-size: 16px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">{{ rowName }}</div>
<div style="font-size: 12px; color: #5c5c64">{{ colName }}</div>
</div>
<button class="x" aria-label="Avmarkera" title="Avmarkera (Esc)" onClick="{{ clear }}">""" + ic(CLOSE) + """</button>
</div>
"""

def sq(n):
    return '<span style="width: 22px; height: 22px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 3px">' + ''.join('<span style="border: 1.5px solid #18181b; border-radius: 1px; display: block; box-sizing: border-box"></span>' for _ in range(n)) + '</span>'

def thumb(bg, bar, serif=False):
    fam = 'Georgia, serif' if serif else 'inherit'
    return '<span style="width: 52px; height: 30px; box-sizing: border-box; border: 1px solid #c6c6c0; border-radius: 2px; background: ' + bg + '; display: flex; flex-direction: column; justify-content: center; gap: 3px; padding: 0 6px"><span style="height: ' + str(bar) + 'px; width: 60%; background: #18181b; display: block"></span><span style="height: 1px; background: #8a8a90; display: block"></span><span style="height: 1px; background: #8a8a90; display: block"></span></span>'

def fold_head(key, label, count, first=False):
    return ('<button class="grp" style="border: 0; background: transparent; padding: 0; cursor: pointer; width: 100%; font-family: inherit' + ('; margin-top: 0' if first else '') + '" onClick="{{ fg.' + key + '.t }}">'
            + '<span style="display: inline-flex; align-items: center; gap: 6px"><span style="{{ fg.' + key + '.ar }}">▾</span>' + label + '</span><span class="n">{{ ' + count + ' }}</span></button>')

VAD_A = fold_head('info', 'Uppgifter', 'infoCount', True) + """
<sc-if value="{{ fg.info.open }}" hint-placeholder-val="{{ true }}">""" + CHIPS_INFO + """</sc-if>
""" + fold_head('prod', 'Produkter', 'prodCount') + """
<sc-if value="{{ fg.prod.open }}" hint-placeholder-val="{{ true }}">
""" + VAD_ROOT.split('<span class="n">{{ prodCount }}</span></div>', 1)[1] + """
</sc-if>
""" + fold_head('parts', 'På sidan', 'partCount') + """
<sc-if value="{{ fg.parts.open }}" hint-placeholder-val="{{ true }}">
<div style="display: flex; flex-wrap: wrap; gap: 6px">
<sc-for list="{{ partChips }}" as="ch" hint-placeholder-count="3">
<button class="chip" style="{{ ch.st }}" onClick="{{ ch.toggle }}">
<sc-if value="{{ ch.on }}" hint-placeholder-val="{{ true }}">""" + ic(CHECK, 12) + """</sc-if>
<sc-if value="{{ ch.off }}" hint-placeholder-val="{{ false }}">""" + ic(PLUS, 12) + """</sc-if>
<span>{{ ch.name }}</span>
</button>
</sc-for>
</div>
</sc-if>
"""

VAD_A_OLD = VAD_ROOT + """
<div class="grp"><span>På sidan</span><span class="n">{{ partCount }}</span></div>
<div style="display: flex; flex-wrap: wrap; gap: 6px">
<sc-for list="{{ partChips }}" as="ch" hint-placeholder-count="3">
<button class="chip" style="{{ ch.st }}" onClick="{{ ch.toggle }}">
<sc-if value="{{ ch.on }}" hint-placeholder-val="{{ true }}">""" + ic(CHECK, 12) + """</sc-if>
<sc-if value="{{ ch.off }}" hint-placeholder-val="{{ false }}">""" + ic(PLUS, 12) + """</sc-if>
<span>{{ ch.name }}</span>
</button>
</sc-for>
</div>
"""

def door(key, inner, label):
    return '<button class="tile" onClick="{{ door.%s }}">%s%s</button>' % (key, inner, label)

HUR_A_ROOT = """
<div class="grp" style="margin-top: 0"><span>Mall</span><span class="n">3 av 11 visas här</span></div>
<div style="display: flex; gap: 8px">
""" + tile('mallTokyo', thumb('#ffffff', 2), 'Tokyo Precision') + tile('mallSwiss', thumb('#ffffff', 5), 'Swiss Index') + tile('mallSand', thumb('#f6efe2', 3), 'Warm Sand') + """
</div>
<div class="grp"><span>Visa produkterna som</span></div>
<div style="display: flex; gap: 8px">
""" + tile('viewTable', lines(4), 'Tabell') + tile('viewGrid', sq(4), 'Bilder') + """
</div>
<div class="grp"><span>Ton</span></div>
<div style="display: flex; gap: 8px">
""" + tile('toneLight', '<span style="width: 44px; height: 22px; border-radius: 3px; background: #ffffff; border: 1px solid #c6c6c0; display: block; box-sizing: border-box"></span>', 'Ljus') + tile('toneDark', '<span style="width: 44px; height: 22px; border-radius: 3px; background: #18181b; display: block"></span>', 'Mörk') + """
</div>
<div class="grp"><span>Finslipa</span></div>
<div style="display: flex; gap: 8px">
""" + door('farg', ic(PALETTE, 20), 'Färger') + door('typ', '<span style="font-family: Georgia, serif; font-size: 18px; line-height: 20px">Aa</span>', 'Typsnitt') + door('bild', rect(24, 18), 'Bilder') + """
</div>
<div style="display: flex; gap: 8px">
""" + door('luft', lines(3), 'Luft') + door('sidan', rect(16, 21), 'Sidan') + door('kort', sq(4), 'Kort och tabell') + """
</div>
"""

def sw(c):
    return '<span style="width: 22px; height: 22px; border-radius: 11px; background: ' + c + '; display: block"></span>'

HUR_A_DOOR = """
<div style="display: flex; align-items: baseline; gap: 10px; margin-bottom: 2px">
<button class="link" onClick="{{ doorBack }}">‹ Utseende</button>
<span style="font-size: 14px; font-weight: 600">{{ doorTitle }}</span>
</div>
<sc-if value="{{ dFarg }}" hint-placeholder-val="{{ false }}">
<div class="grp" style="margin-top: 0"><span>Färg på namn och pris</span></div>
<div style="display: flex; gap: 8px">
""" + tile('palSvart', sw('#18181b'), 'Svart') + tile('palSkog', sw('#2f4a2f'), 'Skog') + tile('palTegel', sw('#8a3b2a'), 'Tegel') + """
</div>
</sc-if>
<sc-if value="{{ dTyp }}" hint-placeholder-val="{{ false }}">
<div class="grp" style="margin-top: 0"><span>Typsnitt i rubriker och namn</span></div>
<div style="display: flex; gap: 8px">
""" + tile('fontSerif', '<span style="font-family: Georgia, serif; font-size: 20px; line-height: 22px">Aa</span>', 'Klassisk') + tile('fontSans', '<span style="font-size: 20px; line-height: 22px">Aa</span>', 'Ren') + tile('fontMono', '<span class="mono" style="font-size: 18px; line-height: 22px">Aa</span>', 'Teknisk') + """
</div>
</sc-if>
<sc-if value="{{ dBild }}" hint-placeholder-val="{{ false }}">
<div class="grp" style="margin-top: 0"><span>Bildens form</span></div>
<div style="display: flex; gap: 8px">
""" + tile('shape11', rect(22, 22), 'Kvadrat') + tile('shape34', rect(17, 22), 'Stående') + tile('shape43', rect(24, 18), 'Liggande') + """
</div>
<div class="grp"><span>Bildens storlek</span></div>
<div style="display: flex; gap: 8px">
""" + tile('isS', rect(12, 12), 'Liten') + tile('isM', rect(17, 17), 'Mellan') + tile('isL', rect(22, 22), 'Stor') + """
</div>
</sc-if>
<sc-if value="{{ dLuft }}" hint-placeholder-val="{{ false }}">
<div class="grp" style="margin-top: 0"><span>Luft mellan produkterna</span></div>
<div style="display: flex; gap: 8px">
""" + tile('densAiry', lines(2), 'Luftig') + tile('densNormal', lines(3), 'Lagom') + tile('densTight', lines(5), 'Tät') + """
</div>
</sc-if>
"""

FOLD = """
<button class="big" style="height: 40px; margin-top: 8px" onClick="{{ foldT }}"><span>Finjustera</span><span class="sub">{{ foldCount }}</span></button>
<sc-if value="{{ foldOpen }}" hint-placeholder-val="{{ false }}">
<div style="display: flex; flex-direction: column">
<sc-for list="{{ foldRows }}" as="f" hint-placeholder-count="6">
<div style="{{ f.st }}">{{ f.name }}</div>
</sc-for>
</div>
</sc-if>
"""

def paper(extra=''):
    return '<div style="{{ paperSt }}" onClick="{{ stop }}">' + TABLE + extra + '</div>'

SEARCH_ICON = '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.5"></circle><path d="M10.5 10.5L14 14"></path></svg>'

TREE = """
<sc-if value="{{ treeOpen }}" hint-placeholder-val="{{ false }}">
<div class="pop" style="position: absolute; top: 100%; left: 12px; right: 12px; margin-top: 4px; z-index: 8; gap: 2px; max-height: 520px; overflow: auto" onClick="{{ stop }}">
<div class="mono" style="font-size: 10px; letter-spacing: .08em; color: #5c5c64; padding: 0 6px 4px">KATALOGEN BESTÅR AV</div>
<sc-for list="{{ tree }}" as="n" hint-placeholder-count="8">
<div style="{{ n.rowSt }}">
<sc-if value="{{ n.hasKids }}" hint-placeholder-val="{{ false }}"><button class="tw" aria-label="Fäll ut" onClick="{{ n.toggle }}">{{ n.arrow }}</button></sc-if>
<sc-if value="{{ n.leaf }}" hint-placeholder-val="{{ true }}"><span style="width: 18px; display: inline-block"></span></sc-if>
<sc-if value="{{ n.live }}" hint-placeholder-val="{{ true }}"><button class="tr" style="{{ n.st }}" onClick="{{ n.go }}"><span>{{ n.name }}</span><span class="n" style="margin-left: auto">{{ n.meta }}</span></button></sc-if>
<sc-if value="{{ n.dead }}" hint-placeholder-val="{{ false }}"><span style="display: flex; align-items: center; gap: 6px; width: 100%; min-height: 30px; padding: 0 6px; font-size: 13px; color: #8a8a90"><span>{{ n.name }}</span><span class="n" style="margin-left: auto">{{ n.meta }}</span></span></sc-if>
</div>
</sc-for>
</div>
</sc-if>
"""

HEAD_A = """
<div style="padding: 12px 16px 10px; border-bottom: 1px solid #dcdcd6; display: flex; flex-direction: column; gap: 10px; position: relative">
<label class="srch">""" + SEARCH_ICON + """<input type="text" aria-label="Sök" placeholder="Sök inställning, uppgift eller produkt" value="{{ q }}" onChange="{{ onQ }}"></input>
<sc-if value="{{ hasQ }}" hint-placeholder-val="{{ false }}"><button class="x" style="width: 22px; height: 22px" aria-label="Rensa sökningen" onClick="{{ clearQ }}">""" + ic(CLOSE, 12) + """</button></sc-if>
</label>
<sc-if value="{{ hasSel }}" hint-placeholder-val="{{ false }}">
<div style="display: flex; align-items: center; flex-wrap: wrap; gap: 0">
<sc-for list="{{ crumbs }}" as="cr" hint-placeholder-count="5">
<sc-if value="{{ cr.sep }}" hint-placeholder-val="{{ false }}"><span style="color: #a0a0a6; font-size: 12px; padding: 0 1px">›</span></sc-if>
<button class="crumb" style="{{ cr.st }}" title="{{ cr.tip }}" onClick="{{ cr.go }}">{{ cr.name }}</button>
</sc-for>
<div style="flex: 1 1 auto"></div>
<button class="x" style="width: 24px; height: 24px" aria-label="Visa alla nivåer" title="Visa alla nivåer" onClick="{{ treeT }}">▾</button>
<button class="x" style="width: 24px; height: 24px" aria-label="Avmarkera" title="Avmarkera (Esc)" onClick="{{ clear }}">""" + ic(CLOSE, 12) + """</button>
</div>
</sc-if>
<sc-if value="{{ noSel }}" hint-placeholder-val="{{ true }}">
<button style="display: flex; align-items: center; gap: 8px; border: 0; background: transparent; padding: 2px 0; cursor: pointer; text-align: left; color: #18181b" title="Visa vad katalogen består av" onClick="{{ treeT }}">
<span><span style="display: block; font-size: 16px; font-weight: 600">Hela katalogen <span style="{{ treeArrowSt }}">▾</span></span>
<span style="display: block; font-size: 12px; color: #5c5c64">Klicka här eller i katalogen för att peka ut en del</span></span>
</button>
</sc-if>
""" + TREE + """
</div>
"""

HITS_A = """
<div class="grp" style="margin-top: 0"><span>Träffar</span><span class="n">{{ hitCount }}</span></div>
<div style="display: flex; flex-direction: column">
<sc-for list="{{ hits }}" as="h" hint-placeholder-count="6">
<button class="hit" onClick="{{ h.go }}"><span>{{ h.name }}</span><span class="mono" style="font-size: 10px; color: #5c5c64; white-space: nowrap">{{ h.where }}</span></button>
</sc-for>
</div>
<sc-if value="{{ noHits }}" hint-placeholder-val="{{ false }}"><div style="font-size: 12px; color: #5c5c64">Inget heter så. Prova ett annat ord.</div></sc-if>
"""

LOOK_LVL_A = """
<div class="grp" style="margin-top: 0"><span>Gäller</span></div>
<sc-if value="{{ lvlField }}" hint-placeholder-val="{{ true }}">
<div class="seg">
<button style="{{ scOneSt }}" onClick="{{ scOne }}">Bara här</button>
<button style="{{ scAllSt }}" onClick="{{ scAll }}">{{ scAllLabel }}</button>
</div>
</sc-if>
<sc-if value="{{ lvlUp }}" hint-placeholder-val="{{ false }}">
<div style="font-size: 13px; font-weight: 500">{{ lvlScope }}</div>
</sc-if>
<sc-if value="{{ inhShow }}" hint-placeholder-val="{{ false }}">
<div class="inh"><span>{{ inhText }}</span>
<sc-if value="{{ inhCanReset }}" hint-placeholder-val="{{ false }}"><button class="link" onClick="{{ inhReset }}">↺ {{ inhResetLabel }}</button></sc-if>
</div>
</sc-if>
<sc-if value="{{ selIsImgA }}" hint-placeholder-val="{{ false }}">
<div class="grp"><span>Bildens form</span><span class="n">alla bilder</span></div>
<div style="display: flex; gap: 8px">
""" + tile('shape11', rect(22, 22), 'Kvadrat') + tile('shape34', rect(17, 22), 'Stående') + tile('shape43', rect(24, 18), 'Liggande') + """
</div>
</sc-if>
<sc-if value="{{ selIsTextA }}" hint-placeholder-val="{{ true }}">
<div class="grp"><span>Textens storlek</span></div>
<div style="display: flex; gap: 8px">
""" + tile('tsS', '<span style="font-size: 12px; line-height: 22px">A</span>', 'Liten') + tile('tsM', '<span style="font-size: 16px; line-height: 22px">A</span>', 'Mellan') + tile('tsL', '<span style="font-size: 21px; line-height: 22px">A</span>', 'Stor') + """
</div>
<div class="grp"><span>Tjocklek</span></div>
<div style="display: flex; gap: 8px">
""" + tile('wN', '<span style="font-size: 18px; line-height: 22px; font-weight: 400">Aa</span>', 'Normal') + tile('wB', '<span style="font-size: 18px; line-height: 22px; font-weight: 700">Aa</span>', 'Fet') + """
</div>
</sc-if>
"""

BAR_A = """
<sc-if value="{{ barShow }}" hint-placeholder-val="{{ false }}">
<div style="{{ barPosA }}" onClick="{{ stop }}">
<span class="mono" style="font-size: 10px; letter-spacing: .06em; color: #c9c9c4; padding: 0 6px 0 8px; white-space: nowrap">{{ barLabel }}</span>
<button class="fb" style="{{ fbVadSt }}" title="Vad visas" aria-label="Vad visas" onClick="{{ popVadA }}">""" + ic(FILTER) + """</button>
<button class="fb" style="{{ fbHurSt }}" title="Utseende" aria-label="Utseende" onClick="{{ popHurA }}">""" + ic(PALETTE) + """</button>
</div>
<sc-if value="{{ popAVad }}" hint-placeholder-val="{{ false }}">
<div class="pop" style="{{ popPosA }}" onClick="{{ stop }}">
<button class="mi" onClick="{{ hideCol }}">""" + ic(EYEOFF) + """<span>Dölj kolumnen {{ colName }}</span></button>
<button class="mi" onClick="{{ hideRow }}">""" + ic(EYEOFF) + """<span>Dölj produkten {{ rowName }}</span></button>
<sc-if value="{{ anyAdd }}" hint-placeholder-val="{{ true }}">
<div class="grp" style="margin-top: 4px"><span>Visa mer bredvid</span></div>
""" + ADD_CHIPS + """
</sc-if>
</div>
</sc-if>
<sc-if value="{{ popAHur }}" hint-placeholder-val="{{ false }}">
<div class="pop" style="{{ popPosA }}" onClick="{{ stop }}">
<sc-if value="{{ selIsTextA }}" hint-placeholder-val="{{ true }}">
<div class="grp" style="margin-top: 0"><span>Textens storlek</span><span class="n">{{ quickScope }}</span></div>
<div style="display: flex; gap: 8px">
""" + tile('tsS', '<span style="font-size: 12px; line-height: 22px">A</span>', 'Liten') + tile('tsM', '<span style="font-size: 16px; line-height: 22px">A</span>', 'Mellan') + tile('tsL', '<span style="font-size: 21px; line-height: 22px">A</span>', 'Stor') + """
</div>
</sc-if>
<sc-if value="{{ selIsImgA }}" hint-placeholder-val="{{ false }}">
<div class="grp" style="margin-top: 0"><span>Bildens form</span><span class="n">alla bilder</span></div>
<div style="display: flex; gap: 8px">
""" + tile('shape11', rect(22, 22), 'Kvadrat') + tile('shape34', rect(17, 22), 'Stående') + tile('shape43', rect(24, 18), 'Liggande') + """
</div>
</sc-if>
<button class="link" style="align-self: flex-start" onClick="{{ moreInPanel }}">Mer i panelen ›</button>
</div>
</sc-if>
</sc-if>
"""

# ---------- A: två lägen i panelen ----------
A = """
<div style="flex: 1 1 auto; display: flex; min-height: 0">
<div style="flex: 1 1 auto; min-width: 0; background: #e9e9e3; padding: 28px 40px; overflow: hidden; position: relative" onClick="{{ clear }}">
""" + paper(BAR_A) + TOAST + """
</div>
<div style="width: 340px; flex: 0 0 auto; border-left: 1px solid #dcdcd6; background: #f6f6f1; display: flex; flex-direction: column; overflow: auto">
""" + HEAD_A + """
<sc-if value="{{ hasQ }}" hint-placeholder-val="{{ false }}">
<div style="padding: 14px 20px 20px; display: flex; flex-direction: column; gap: 6px">""" + HITS_A + """</div>
</sc-if>
<sc-if value="{{ noQ }}" hint-placeholder-val="{{ true }}">
<div style="display: flex; padding: 14px 20px 0">
<button class="tab" style="{{ tabVadSt }}" onClick="{{ tabVad }}">""" + ic(FILTER, 20) + """<span>Vad visas</span></button>
<button class="tab" style="{{ tabHurSt }}" onClick="{{ tabHur }}">""" + ic(PALETTE, 20) + """<span>Utseende</span></button>
</div>
<div style="padding: 16px 20px 20px; display: flex; flex-direction: column; gap: 8px">
<sc-if value="{{ aVad }}" hint-placeholder-val="{{ true }}">""" + VAD_A + """</sc-if>
<sc-if value="{{ aHurRoot }}" hint-placeholder-val="{{ false }}">""" + HUR_A_ROOT + """</sc-if>
<sc-if value="{{ aHurDoor }}" hint-placeholder-val="{{ false }}">""" + HUR_A_DOOR + """</sc-if>
<sc-if value="{{ aHurSel }}" hint-placeholder-val="{{ false }}">""" + LOOK_LVL_A + """</sc-if>
<sc-if value="{{ aHurFold }}" hint-placeholder-val="{{ false }}">""" + FOLD + """</sc-if>
</div>
</sc-if>
</div>
</div>
"""

# ---------- B: verktygen vid handen ----------
B_FLOAT = """
<sc-if value="{{ hasSel }}" hint-placeholder-val="{{ false }}">
<div style="{{ barPos }}" onClick="{{ stop }}">
<button class="fb" onClick="{{ hideCol }}">""" + ic(EYEOFF) + """<span>Dölj kolumnen</span></button>
<button class="fb" onClick="{{ hideRow }}">""" + ic(EYEOFF) + """<span>Dölj produkten</span></button>
<span style="width: 1px; height: 18px; background: #5c5c64; display: block"></span>
<button class="fb" style="{{ fbAddSt }}" onClick="{{ popAddT }}">""" + ic(PLUS) + """<span>Visa mer bredvid</span></button>
<button class="fb" style="{{ fbLookSt }}" onClick="{{ popLookT }}">""" + ic(BRUSH) + """<span>Utseende</span></button>
</div>
<sc-if value="{{ popAdd }}" hint-placeholder-val="{{ false }}">
<div class="pop" style="{{ popPos }}" onClick="{{ stop }}">""" + ADD_CHIPS + """</div>
</sc-if>
<sc-if value="{{ popLook }}" hint-placeholder-val="{{ false }}">
<div class="pop" style="{{ popPos }}" onClick="{{ stop }}">""" + LOOK_SEL + """</div>
</sc-if>
</sc-if>
"""

B = """
<div style="flex: 1 1 auto; min-height: 0; background: #e9e9e3; padding: 28px 40px; overflow: hidden; position: relative" onClick="{{ clear }}">
""" + paper(B_FLOAT) + TOAST + """
<sc-if value="{{ noSel }}" hint-placeholder-val="{{ true }}">
<sc-if value="{{ popVad }}" hint-placeholder-val="{{ false }}">
<div class="pop" style="position: absolute; left: 50%; bottom: 84px; transform: translateX(-50%); width: 400px; z-index: 7" onClick="{{ stop }}">""" + VAD_ROOT + """</div>
</sc-if>
<sc-if value="{{ popHur }}" hint-placeholder-val="{{ false }}">
<div class="pop" style="position: absolute; left: 50%; bottom: 84px; transform: translateX(-50%); width: 340px; z-index: 7" onClick="{{ stop }}">""" + LOOK_ROOT + """</div>
</sc-if>
<div style="position: absolute; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 7; display: flex; gap: 4px; padding: 4px; background: #18181b; border-radius: 26px; box-shadow: 0 8px 24px rgba(24,24,27,.25)" onClick="{{ stop }}">
<button class="dock" style="{{ dockVadSt }}" onClick="{{ popVadT }}">""" + ic(EYE, 18) + """<span>Vad visas</span></button>
<button class="dock" style="{{ dockHurSt }}" onClick="{{ popHurT }}">""" + ic(BRUSH, 18) + """<span>Utseende</span></button>
</div>
</sc-if>
</div>
"""

# ---------- C: katalogen är menyn ----------
C = """
<div style="flex: 1 1 auto; display: flex; min-height: 0">
<div style="flex: 1 1 auto; min-width: 0; background: #e9e9e3; overflow: hidden; position: relative; display: flex; flex-direction: column" onClick="{{ clear }}">
<sc-if value="{{ edit }}" hint-placeholder-val="{{ false }}">
<div style="flex: 0 0 auto; display: flex; align-items: center; gap: 12px; padding: 10px 40px; background: #ecefdc; border-bottom: 1px solid #c9d19a" onClick="{{ stop }}">
<div style="font-size: 14px; font-weight: 600">Bocka i det som ska vara med</div>
""" + CHIPS_CAT + """
<div style="flex: 1 1 auto"></div>
<div class="mono" style="font-size: 11px; color: #3e3e46">{{ infoCount }} uppgifter · {{ prodCount }} produkter</div>
<button class="tb" style="background: #5a6a0c; color: #fafaf7; height: 34px; padding: 0 18px" onClick="{{ editOff }}">Klar</button>
</div>
</sc-if>
<div style="flex: 1 1 auto; padding: 28px 40px; overflow: hidden">
""" + paper() + """
</div>
""" + TOAST + """
</div>
<sc-if value="{{ notEdit }}" hint-placeholder-val="{{ true }}">
<div style="width: 340px; flex: 0 0 auto; border-left: 1px solid #dcdcd6; background: #f6f6f1; display: flex; flex-direction: column; overflow: auto">
<sc-if value="{{ hasSel }}" hint-placeholder-val="{{ false }}">
""" + SEL_HEAD + """
<div style="padding: 16px 20px 4px; display: flex; flex-direction: column; gap: 8px">""" + HIDE_BTNS + """</div>
<div style="padding: 12px 20px 20px; display: flex; flex-direction: column; gap: 8px">""" + LOOK_SEL + """</div>
</sc-if>
<sc-if value="{{ noSel }}" hint-placeholder-val="{{ true }}">
<div style="padding: 16px 20px; border-bottom: 1px solid #dcdcd6; display: flex; flex-direction: column; gap: 8px">
<button class="big" style="height: 54px; border-color: #5a6a0c; background: #ecefdc; font-weight: 600" onClick="{{ editOn }}">""" + ic(EYE, 20) + """<span>Välj vad som visas</span></button>
<div class="mono" style="font-size: 11px; color: #5c5c64">{{ infoCount }} uppgifter · {{ prodCount }} produkter</div>
</div>
<div style="padding: 16px 20px 20px; display: flex; flex-direction: column; gap: 8px">""" + LOOK_ROOT + """</div>
</sc-if>
</div>
</sc-if>
</div>
"""

JS = r"""
class Component extends DCLogic {
constructor(p) {
  super(p);
  this.state = { sel: null, hiddenC: ['more', 'desc', 'brand', 'link', 'stock'], order: ['img', 'sku', 'name', 'price', 'color'], hiddenR: [], history: [], toast: null,
    tone: 'light', font: 'mono', dens: 'normal', shape: '1:1', isize: 'M', cs: { }, tab: 'vad', pop: null, edit: false,
    mall: 'tokyo', paperBg: '#ffffff', view: 'table', pal: 'svart', door: null, fold: false, parts: { head: true, num: false, lines: true },
    ov: { }, lvl: 'field', scope: 'all', q: '', hl: null, hlCol: null, tree: false, treeX: { prod: true }, shut: { } };
}
data() {
  return {
    all: ['img', 'sku', 'name', 'price', 'color', 'more', 'desc', 'brand', 'link', 'stock'],
    cats: ['Väskor', 'Böcker', 'Övrigt'],
    cols: {
      img: { name: 'Bild', kind: 'img', w: 72, we: 64 }, sku: { name: 'SKU', kind: 'other', w: 110, we: 92 }, name: { name: 'Produktnamn', kind: 'name', w: 280, we: 200 },
      price: { name: 'Pris', kind: 'price', w: 110, we: 92 }, color: { name: 'Färg', kind: 'other', w: 110, we: 88 }, more: { name: 'Fler bilder', kind: 'img', w: 110, we: 110 },
      desc: { name: 'Beskrivning', kind: 'other', w: 170, we: 140 }, brand: { name: 'Varumärke', kind: 'other', w: 120, we: 110 }, link: { name: 'Produktlänk', kind: 'other', w: 150, we: 124 },
      stock: { name: 'Lagerstatus', kind: 'other', w: 120, we: 116 }
    },
    rows: [
      { name: 'Bottle Bag', cat: 'Väskor', sku: 'SQA2301', price: '27,60 EUR', color: 'Black', more: 'B', desc: 'A practical bag…', brand: 'Sandqvist', link: 'sandqvist.com/…', stock: 'I lager' },
      { name: 'Cabin', cat: 'Böcker', sku: 'TH9780', price: '25 EUR', color: '', more: 'C', desc: 'A book about…', brand: 'Sandqvist', link: 'sandqvist.com/…', stock: 'I lager' },
      { name: 'Apron', cat: 'Övrigt', sku: 'SQA2298', price: '59,60 EUR', color: 'Black', more: 'A', desc: 'Heavy canvas…', brand: 'Sandqvist', link: 'sandqvist.com/…', stock: 'Få kvar' },
      { name: 'Clothing & Shoe Mist', cat: 'Övrigt', sku: '1000110', price: '29 EUR', color: '', more: 'C', desc: 'Freshens…', brand: 'Sandqvist', link: 'sandqvist.com/…', stock: 'I lager' },
      { name: 'Eat Weeds', cat: 'Böcker', sku: 'TH9781', price: '29 EUR', color: '', more: 'E', desc: 'A field guide…', brand: 'Sandqvist', link: 'sandqvist.com/…', stock: 'I lager' },
      { name: 'Half Moon Bag', cat: 'Väskor', sku: '258005999', price: '169 EUR', color: 'Black', more: 'H', desc: 'Curved bag…', brand: 'Sandqvist', link: 'sandqvist.com/…', stock: 'I lager' },
      { name: 'Rucksack', cat: 'Väskor', sku: '258004999', price: '189 EUR', color: 'Dark Green', more: 'R', desc: 'Roll-top…', brand: 'Sandqvist', link: 'sandqvist.com/…', stock: 'I lager' },
      { name: '3-Way Bag L', cat: 'Väskor', sku: '257103999', price: '329 EUR', color: 'Black', more: '3', desc: 'Carry three ways…', brand: 'Sandqvist', link: 'sandqvist.com/…', stock: 'Slut' }
    ]
  };
}
renderVals() {
  const MODE = '__MODE__';
  const D = this.data();
  const cols = D.cols;
  const rows = D.rows;
  const s = this.state;
  const dark = s.tone === 'dark';
  const edit = MODE === 'C' && s.edit;
  const live = (i) => !s.hiddenR.includes(i);
  const visIdx = rows.map((r, i) => i).filter(live);
  const sel = !edit && s.sel && live(s.sel.r) && s.order.includes(s.sel.c) ? s.sel : null;
  const selRow = sel ? rows[sel.r] : null;
  const selCol = sel ? cols[sel.c] : null;
  const keys = edit ? D.all : s.order;
  const rowIdx = edit ? rows.map((r, i) => i) : visIdx;
  const rowH = edit ? 44 : s.dens === 'airy' ? 64 : s.dens === 'tight' ? 40 : 52;
  const W = (k) => (edit ? cols[k].we : cols[k].w);
  const stop = (e) => { if (e && e.stopPropagation) e.stopPropagation(); };
  const snap = () => ({ hiddenC: s.hiddenC.slice(), order: s.order.slice(), hiddenR: s.hiddenR.slice() });
  const change = (patch, toast) => this.setState({ ...patch, history: [...s.history, snap()], toast: edit ? null : toast, pop: MODE === 'B' && !patch.sel && patch.sel !== null ? s.pop : null });
  const toggleCol = (k) => {
    if (s.order.includes(k)) { change({ order: s.order.filter((x) => x !== k), hiddenC: [...s.hiddenC, k] }, cols[k].name + ' visas inte längre'); return; }
    let order = edit ? D.all.filter((x) => x === k || s.order.includes(x)) : [...s.order, k];
    if (!edit && MODE === 'A' && sel) { order = s.order.slice(); order.splice(order.indexOf(sel.c) + 1, 0, k); }
    change({ order, hiddenC: s.hiddenC.filter((x) => x !== k) }, cols[k].name + ' visas nu');
  };
  const toggleRow = (i) => {
    if (s.hiddenR.includes(i)) change({ hiddenR: s.hiddenR.filter((x) => x !== i) }, rows[i].name + ' visas igen');
    else change({ hiddenR: [...s.hiddenR, i] }, rows[i].name + ' visas inte längre');
  };
  const fam = s.font === 'serif' ? 'Georgia, serif' : s.font === 'mono' ? "'JetBrains Mono', ui-monospace, monospace" : "'Inter Tight', system-ui, sans-serif";
  const ink = dark ? '#fafaf7' : '#18181b';
  const soft = dark ? '#c9c9c4' : '#3e3e46';
  const strong = dark ? '#fafaf7' : s.pal === 'skog' ? '#2f4a2f' : s.pal === 'tegel' ? '#8a3b2a' : '#18181b';
  const ovOf = (k, ri, prop, from) => {
    const r = ri == null ? null : rows[ri];
    const chain = [];
    if (ri != null) chain.push(['x:' + ri + ':' + k, 'field'], ['p:' + ri, 'prod'], ['ch:' + r.cat, 'chap']);
    chain.push(['c:' + k, 'col']);
    const start = from ? chain.findIndex((c) => c[1] === from) : 0;
    for (const [key, lv] of chain.slice(Math.max(0, start))) { const o = s.ov[key]; if (o && o[prop] !== undefined) return { v: o[prop], key, lv }; }
    return null;
  };
  const tsOf = (k, ri) => {
    const c = cols[k];
    const os = ovOf(k, ri, 'size'); const ob = ovOf(k, ri, 'bold');
    const cst = { size: os ? os.v : undefined, bold: ob ? ob.v : undefined };
    const fs = edit ? 12 : cst.size === 'S' ? 11 : cst.size === 'L' ? 15 : 12;
    const bold = cst.bold === undefined ? c.kind === 'name' : cst.bold;
    let ts = 'font-size: ' + fs + 'px; color: ' + (c.kind === 'name' || c.kind === 'price' ? strong : soft) + ';';
    if (bold) ts += ' font-weight: 600;';
    if (c.kind === 'name') ts += ' text-transform: uppercase; font-family: ' + fam + ';';
    return ts;
  };
  const boxSt = (on) => 'width: 16px; height: 16px; flex: 0 0 auto; box-sizing: border-box; border-radius: 3px; display: inline-flex; align-items: center; justify-content: center; vertical-align: middle; border: 1.5px solid ' + (on ? '#5a6a0c; background: #5a6a0c' : '#8a8a90; background: #ffffff');
  const outCols = keys.map((k) => {
    const on = s.order.includes(k);
    let hs = 'width: ' + W(k) + 'px; font-family: ' + fam + '; color: ' + ink + '; box-shadow: inset 0 -1px 0 ' + ink + ';';
    if (edit && !on) hs += ' opacity: .45;';
    if (sel && sel.c === k) hs += dark ? ' background: #2c3210; box-shadow: inset 0 -2px 0 #b9c95a;' : ' background: #ecefdc; box-shadow: inset 0 -2px 0 #5a6a0c;';
    return { name: k === 'img' && !edit ? '' : cols[k].name, box: edit, plain: !edit, boxSt: boxSt(on), hs,
      pick: (e) => { stop(e); if (edit) toggleCol(k); else this.setState({ sel: { r: visIdx.length ? visIdx[0] : 0, c: k }, pop: null }); } };
  });
  if (edit) outCols.unshift({ name: '', box: false, plain: true, boxSt: '', hs: 'width: 40px; box-shadow: inset 0 -1px 0 ' + ink + ';', pick: stop });
  const b0 = edit ? 28 : s.isize === 'S' ? 32 : s.isize === 'L' ? 52 : 40;
  const sm = Math.round(b0 * 0.75);
  const iw = s.shape === '3:4' ? sm : b0;
  const ih = s.shape === '4:3' ? sm : b0;
  const outRows = rowIdx.map((i) => {
    const r = rows[i];
    const rowOn = live(i);
    const cells = keys.map((k) => {
      const c = cols[k];
      const colOn = s.order.includes(k);
      const on = sel && sel.r === i && sel.c === k;
      let st = 'width: ' + W(k) + 'px; height: ' + rowH + 'px;';
      if (dark) st += ' border-bottom-color: #3a3a40;';
      if (!s.parts.lines) st += ' border-bottom-color: transparent;';
      if (edit && (!rowOn || !colOn)) st += ' opacity: .35;';
      if (sel && (sel.r === i || sel.c === k)) st += dark ? ' background: #22241a;' : ' background: #f4f6ea;';
      if (on) st += dark ? ' box-shadow: inset 0 0 0 2px #b9c95a; background: #2c3210;' : ' box-shadow: inset 0 0 0 2px #5a6a0c; background: #ecefdc;';
      let ts = tsOf(k, i);
      if (edit && !rowOn) ts += ' text-decoration: line-through;';
      return { st, ts, isBox: false, boxSt: '', isImg: c.kind === 'img', isText: c.kind !== 'img', v: c.kind === 'img' ? (k === 'more' ? r.more : r.name.charAt(0)) : r[k],
        imgSt: 'width: ' + iw + 'px; height: ' + ih + 'px; border-radius: 2px; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 600; background: ' + (dark ? '#2a2a2e' : '#eeeeea') + '; color: ' + soft,
        pick: (e) => { stop(e); if (edit) toggleRow(i); else this.setState({ sel: { r: i, c: k }, pop: null, lvl: 'field', q: '' }); },
        ctx: (e) => { if (e && e.preventDefault) e.preventDefault(); stop(e); if (MODE === 'A' && !edit) this.setState({ sel: { r: i, c: k }, pop: 'avad', lvl: 'field', q: '' }); } };
    });
    if (edit) cells.unshift({ st: 'width: 40px; height: ' + rowH + 'px;', ts: '', isBox: true, boxSt: boxSt(rowOn), isImg: false, isText: false, v: '', imgSt: '', pick: (e) => { stop(e); toggleRow(i); } });
    return { cells };
  });
  const tableW = keys.reduce((a, k) => a + W(k), 0) + (edit ? 40 : 0);
  const basePaper = MODE === 'B' ? 980 : 820;
  const paperW = Math.max(basePaper, tableW + 64);
  let colLeft = 32;
  for (const k of keys) { if (sel && k === sel.c) break; colLeft += W(k); }
  const rowTop = 28 + 46 + 40 + (sel ? visIdx.indexOf(sel.r) : 0) * rowH;
  const floatLeft = Math.max(8, Math.min(colLeft - 8, paperW - 540));
  const isGrid = MODE === 'A' && s.view === 'grid';
  const cards = !isGrid ? [] : visIdx.map((i) => {
    const r = rows[i];
    const on = sel && sel.r === i;
    return { hasImg: s.order.includes('img'), v: r.name.charAt(0),
      st: 'cursor: pointer; padding: 8px; border-radius: 4px; min-width: 0;' + (on ? (dark ? ' box-shadow: 0 0 0 2px #b9c95a;' : ' box-shadow: 0 0 0 2px #5a6a0c; background: #f4f6ea;') : ''),
      imgSt: 'width: ' + (s.isize === 'S' ? 60 : s.isize === 'L' ? 100 : 80) + '%; aspect-ratio: ' + (s.shape === '3:4' ? '3 / 4' : s.shape === '4:3' ? '4 / 3' : '1 / 1') + '; margin-bottom: 8px; border-radius: 2px; display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 600; background: ' + (dark ? '#2a2a2e' : '#eeeeea') + '; color: ' + soft,
      lines: s.order.filter((k) => cols[k].kind !== 'img' && r[k]).map((k) => ({ v: r[k], st: tsOf(k, i) + ' line-height: 1.5; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;' })),
      pick: (e) => { stop(e); this.setState({ sel: { r: i, c: s.order.includes('name') ? 'name' : s.order[0] }, pop: null }); } };
  });
  const tile = (on) => (on ? 'border-color: #5a6a0c; box-shadow: inset 0 0 0 1px #5a6a0c; background: #ecefdc;' : '');
  const set = (patch) => (e) => { stop(e); this.setState(patch); };
  const selK = sel ? sel.c : null;
  const lvl = MODE === 'A' ? s.lvl : 'field';
  const tgtLv = lvl === 'field' ? (MODE === 'A' && s.scope === 'one' ? 'field' : 'col') : lvl;
  const tgtKey = !sel ? null : tgtLv === 'field' ? 'x:' + sel.r + ':' + selK : tgtLv === 'prod' ? 'p:' + sel.r : tgtLv === 'chap' ? 'ch:' + selRow.cat : 'c:' + selK;
  const effAt = (prop) => { if (!sel) return null; const o = ovOf(selK, tgtLv === 'col' ? null : sel.r, prop, tgtLv === 'col' ? null : tgtLv); return o; };
  const es = effAt('size'); const eb = effAt('bold');
  const curSize = es ? es.v : 'M';
  const curBold = eb ? eb.v : !!selCol && selCol.kind === 'name';
  const setCs = (patch) => (e) => { stop(e); if (!tgtKey) return; this.setState({ ov: { ...s.ov, [tgtKey]: { ...(s.ov[tgtKey] || { }), ...patch } } }); };
  const t = {
    toneLight: { st: tile(!dark), pick: set({ tone: 'light' }) }, toneDark: { st: tile(dark), pick: set({ tone: 'dark' }) },
    fontSerif: { st: tile(s.font === 'serif'), pick: set({ font: 'serif' }) }, fontSans: { st: tile(s.font === 'sans'), pick: set({ font: 'sans' }) }, fontMono: { st: tile(s.font === 'mono'), pick: set({ font: 'mono' }) },
    densAiry: { st: tile(s.dens === 'airy'), pick: set({ dens: 'airy' }) }, densNormal: { st: tile(s.dens === 'normal'), pick: set({ dens: 'normal' }) }, densTight: { st: tile(s.dens === 'tight'), pick: set({ dens: 'tight' }) },
    shape11: { st: tile(s.shape === '1:1'), pick: set({ shape: '1:1' }) }, shape34: { st: tile(s.shape === '3:4'), pick: set({ shape: '3:4' }) }, shape43: { st: tile(s.shape === '4:3'), pick: set({ shape: '4:3' }) },
    isS: { st: tile(s.isize === 'S'), pick: set({ isize: 'S' }) }, isM: { st: tile(s.isize === 'M'), pick: set({ isize: 'M' }) }, isL: { st: tile(s.isize === 'L'), pick: set({ isize: 'L' }) },
    tsS: { st: tile(curSize === 'S'), pick: setCs({ size: 'S' }) }, tsM: { st: tile(curSize === 'M'), pick: setCs({ size: 'M' }) }, tsL: { st: tile(curSize === 'L'), pick: setCs({ size: 'L' }) },
    wN: { st: tile(!curBold), pick: setCs({ bold: false }) }, wB: { st: tile(curBold), pick: setCs({ bold: true }) },
    mallTokyo: { st: tile(s.mall === 'tokyo'), pick: set({ mall: 'tokyo', font: 'mono', paperBg: '#ffffff' }) },
    mallSwiss: { st: tile(s.mall === 'swiss'), pick: set({ mall: 'swiss', font: 'sans', paperBg: '#ffffff' }) },
    mallSand: { st: tile(s.mall === 'sand'), pick: set({ mall: 'sand', font: 'serif', paperBg: '#f6efe2' }) },
    viewTable: { st: tile(s.view === 'table'), pick: set({ view: 'table' }) }, viewGrid: { st: tile(s.view === 'grid'), pick: set({ view: 'grid' }) },
    palSvart: { st: tile(s.pal === 'svart'), pick: set({ pal: 'svart' }) }, palSkog: { st: tile(s.pal === 'skog'), pick: set({ pal: 'skog' }) }, palTegel: { st: tile(s.pal === 'tegel'), pick: set({ pal: 'tegel' }) }
  };
  const FOLD = {
    farg: ['Utseende: Varumärkets eller Mallens', 'Varumärkets färger', 'Färdiga paletter (7)', 'Sidfärg', 'Accent', 'Brödtext', 'Rubriktext', 'Rubrikbakgrund', 'Cellbakgrund', 'Kantlinjer', 'Tabellens utseende (12 teman)', 'Sparade utseenden', 'Logga och hämta från webbplats'],
    typ: ['Bröd: typsnitt och storlek', 'Rubrik: typsnitt, storlek, fet', 'Typsnitt: Varumärkets eller Mallens', 'Textstorlek A− och A+', 'Samma storlek på alla texter', 'Etiketten före värdet: stil, storlek, fet, färg, skiftläge'],
    bild: ['Exakt storlek', 'Fler förhållanden: 2:3 och 16:9', 'Bakgrund: fylld eller genomskinlig', 'Skugga', 'Fokuspunkt', 'Utfallande', 'Bildbakgrundens färg', 'Ta bort bakgrund', 'Svartvitt', 'Mättnad', 'Kategoribildens storlek', 'Miljöbild: kant, storlek, bild'],
    luft: ['Sidmarginal', 'Radavstånd', 'Kolumnavstånd', 'Lås till marginal', 'Bild till text', 'Mellan sektioner', 'Produkter per rad', 'Täthet i korten'],
    sidan: ['Format: A4, Letter, 16:9, Egen', 'Stående eller liggande', 'Bredd och höjd i mm', 'Sidhuvud: justering, logga, textfärg, linje, höjd', 'Sidfot: justering, textfärg, linje, höjd', 'Sidnummer: position, format, färg', 'Storlek på sidhuvud och nummer'],
    kort: ['Upplägg: Klassiskt rutnät, Lookbook, Uppslag, Hjälte, Provark', 'Fältordning', 'Etiketter: Name: X eller NAME X', 'Framhävd produkt', 'Kortet: linje, fyllning, kant, radie, utfyllnad', 'Linje under namnet: färg, tjocklek, längd', 'Färgprickar: visa som, form, storlek, placering, max antal', 'Tillbehör: visa som, fält, rubrik', 'Tabellens kant: celler, rader, ingen'],
    selText: ['Bara den här eller alla', 'Typsnitt', 'Exakt storlek', 'Alla vikter', 'Färg', 'Kursiv', 'Radhöjd', 'Teckenavstånd', 'Skiftläge'],
    selImg: ['Bara den här eller alla', '16:9', 'Fokus i bilden', 'Opacitet', 'Bildfärg: svartvitt, sepia, varm, kall']
  };
  const DOORS = { farg: 'Färger', typ: 'Typsnitt', bild: 'Bilder', luft: 'Luft', sidan: 'Sidan', kort: 'Kort och tabell' };
  const door = { };
  Object.keys(DOORS).forEach((k) => { door[k] = set({ door: k, fold: k === 'sidan' || k === 'kort' }); });
  const hur = MODE === 'A' && s.tab === 'hur';
  const foldKey = sel ? (selCol.kind === 'img' ? 'selImg' : 'selText') : s.door;
  const foldList = hur && foldKey ? FOLD[foldKey] : [];
  const partNames = [['head', 'Sidhuvud'], ['num', 'Sidnummer'], ['lines', 'Linjer mellan raderna']];
  const partChips = partNames.map((p) => { const on = s.parts[p[0]]; return { name: p[1], on, off: !on, st: on ? 'background: #ecefdc; border-color: #5a6a0c;' : 'border-style: dashed; color: #5c5c64;', toggle: (e) => { stop(e); this.setState({ parts: { ...s.parts, [p[0]]: !on } }); } }; });
  const chipOn = 'background: #ecefdc; border-color: #5a6a0c;';
  const chipOff = 'border-style: dashed; color: #5c5c64;';
  const ring = MODE === 'A' ? ' box-shadow: 0 0 0 2px #18181b; border-color: #18181b;' : '';
  const infoChips = D.all.map((k) => { const on = s.order.includes(k); return { name: cols[k].name, on, off: !on, st: (on ? chipOn : chipOff) + ((sel && sel.c === k && lvl === 'field') || (!sel && s.hlCol === k) ? ring : ''), toggle: (e) => { stop(e); toggleCol(k); } }; });
  const catChips = D.cats.map((c) => {
    const idx = rows.map((r, i) => i).filter((i) => rows[i].cat === c);
    const n = idx.filter(live).length;
    const on = n > 0;
    return { label: n === idx.length || n === 0 ? c + ' ' + idx.length : c + ' ' + n + ' av ' + idx.length, on, off: !on, st: (on ? chipOn : chipOff) + (selRow && selRow.cat === c ? ring : ''),
      toggle: (e) => { stop(e); if (n === idx.length) change({ hiddenR: [...s.hiddenR, ...idx] }, c + ' visas inte längre'); else change({ hiddenR: s.hiddenR.filter((x) => !idx.includes(x)) }, c + ' visas igen'); } };
  });
  const selProducts = MODE === 'A' && selRow ? rows.map((r, i) => i).filter((i) => rows[i].cat === selRow.cat).map((i) => ({ name: rows[i].name, on: live(i), off: !live(i), st: (live(i) ? chipOn : chipOff) + (i === sel.r && lvl !== 'chap' ? ring : ''), toggle: (e) => { stop(e); toggleRow(i); } })) : [];
  const hiddenRows = s.hiddenR.filter((i) => rows.some((r, j) => r.cat === rows[i].cat && live(j)) && !(selProducts.length && rows[i].cat === selRow.cat)).map((i) => ({ name: rows[i].name, show: (e) => { stop(e); toggleRow(i); } }));
  const addChips = s.hiddenC.map((k) => ({ name: cols[k].name, add: (e) => {
    stop(e);
    const order = s.order.slice();
    order.splice(sel ? order.indexOf(sel.c) + 1 : order.length, 0, k);
    change({ order, hiddenC: s.hiddenC.filter((x) => x !== k) }, cols[k].name + ' visas nu');
  } }));
  // ---- A: smulor, ärvda värden, sök, menyn vid klicket
    const crumbs = !sel ? [] : [
    { name: 'Katalogen', lv: 'root', tip: 'Hela katalogen', go: set({ sel: null, pop: null, lvl: 'field' }) },
    { name: 'Produktsidor', lv: 'pages', tip: 'Det som gäller alla produktsidor', go: set({ sel: null, pop: null, tab: 'hur', door: 'kort', fold: true }) },
    { name: selRow.cat, lv: 'chap', tip: 'Kapitlet ' + selRow.cat, go: set({ lvl: 'chap', pop: null }) },
    { name: selRow.name, lv: 'prod', tip: 'Produkten ' + selRow.name, go: set({ lvl: 'prod', pop: null }) },
    { name: selCol.name, lv: 'field', tip: selCol.name + ' i ' + selRow.name, go: set({ lvl: 'field', pop: null }) }
  ].map((c, i) => ({ ...c, sep: i > 0, st: c.lv === lvl ? 'color: #18181b; font-weight: 700; background: #ecefdc' : '' }));
  const prop = es ? 'size' : eb ? 'bold' : 'size';
  const src = es || eb;
  const hereKey = tgtKey;
  const hereHas = !!(hereKey && s.ov[hereKey] && Object.keys(s.ov[hereKey]).length);
  const LVNAME = { field: selRow && selCol ? selCol.name + ' i ' + selRow.name : '', prod: selRow ? 'produkten ' + selRow.name : '', chap: selRow ? 'kapitlet ' + selRow.cat : '', col: selCol ? 'kolumnen ' + selCol.name : '' };
  const parentOf = { field: 'prod', prod: 'chap', chap: 'col', col: null };
  let inhText = ''; let inhShow = false;
  if (MODE === 'A' && sel && selCol.kind !== 'img') {
    if (hereHas) { inhShow = true; inhText = '● Ändrat för ' + LVNAME[tgtLv]; }
    else if (src && src.lv !== tgtLv) { inhShow = true; inhText = 'Ärver från ' + LVNAME[src.lv]; }
  }
  const nInCat = selRow ? visIdx.filter((i) => rows[i].cat === selRow.cat).length : 0;
  const lvlScope = lvl === 'prod' ? 'Alla texter i ' + (selRow ? selRow.name : '') : lvl === 'chap' ? 'Alla texter i ' + (selRow ? selRow.cat : '') + ' (' + nInCat + ' produkter)' : '';
  // trädet: vad katalogen består av
  const tx = s.treeX;
  const tgl = (id) => (e) => { stop(e); this.setState({ treeX: { ...tx, [id]: !tx[id] } }); };
  const firstIn = (c) => visIdx.find((i) => rows[i].cat === c);
  const node = (o) => ({ hasKids: false, leaf: true, live: true, dead: false, arrow: '', toggle: stop, meta: '', st: '', rowSt: 'display: flex; align-items: center; padding-left: ' + (o.depth * 16) + 'px', ...o, hasKids: !!o.kids, leaf: !o.kids, arrow: o.kids ? (tx[o.id] ? '▾' : '▸') : '', toggle: o.kids ? tgl(o.id) : stop });
  const here = (lv, ri) => sel && lvl === lv && (ri == null || sel.r === ri) ? 'font-weight: 700; background: #ecefdc' : '';
  const tree = [];
  tree.push(node({ id: 'cover', depth: 0, name: 'Omslag', meta: 'ritas sen', live: false, dead: true }));
  tree.push(node({ id: 'toc', depth: 0, name: 'Innehåll', meta: 'ritas sen', live: false, dead: true }));
  tree.push(node({ id: 'prod', depth: 0, name: 'Produktsidor', meta: D.cats.length + ' kapitel', kids: true, go: set({ tree: false, sel: null, tab: 'hur', door: 'kort', fold: true }) }));
  if (tx.prod) D.cats.forEach((c) => {
    const idx = rows.map((r, i) => i).filter((i) => rows[i].cat === c);
    const fi = firstIn(c);
    tree.push(node({ id: 'ch:' + c, depth: 1, name: c, meta: idx.filter(live).length + ' av ' + idx.length, kids: true, st: here('chap') && selRow && selRow.cat === c ? here('chap') : '',
      go: fi == null ? set({ tree: false, tab: 'vad', sel: null }) : set({ tree: false, sel: { r: fi, c: s.order.includes('name') ? 'name' : s.order[0] }, lvl: 'chap', pop: null }) }));
    if (tx['ch:' + c]) idx.forEach((i) => {
      tree.push(node({ id: 'p:' + i, depth: 2, name: rows[i].name, meta: live(i) ? '' : 'dold', kids: true, st: here('prod', i),
        go: live(i) ? set({ tree: false, sel: { r: i, c: s.order.includes('name') ? 'name' : s.order[0] }, lvl: 'prod', pop: null }) : set({ tree: false, tab: 'vad', sel: null }) }));
      if (tx['p:' + i] && live(i)) s.order.forEach((k) => tree.push(node({ id: 'f:' + i + k, depth: 3, name: cols[k].name, st: here('field', i) && sel.c === k ? here('field', i) : '',
        go: set({ tree: false, sel: { r: i, c: k }, lvl: 'field', pop: null }) })));
    });
  });
  tree.push(node({ id: 'back', depth: 0, name: 'Baksida', meta: 'ritas sen', live: false, dead: true }));
  // sök
  const qv = (s.q || '').trim().toLowerCase();
  const corpus = [];
  Object.keys(FOLD).forEach((k) => { if (k.startsWith('sel')) return; FOLD[k].forEach((n) => corpus.push({ name: n, where: 'Utseende › ' + DOORS[k], go: set({ q: '', sel: null, tab: 'hur', door: k, fold: true, hl: n }) })); });
  Object.keys(DOORS).forEach((k) => corpus.push({ name: DOORS[k], where: 'Utseende', go: set({ q: '', sel: null, tab: 'hur', door: k, fold: false, hl: null }) }));
  [['Mall', 'Tokyo Precision, Swiss Index …'], ['Visa som Tabell eller Bilder', ''], ['Ton: Ljus eller Mörk', '']].forEach((x) => corpus.push({ name: x[0], where: 'Utseende', go: set({ q: '', sel: null, tab: 'hur', door: null, hl: null }) }));
  D.all.forEach((k) => corpus.push({ name: cols[k].name, where: 'Vad visas › Uppgifter', go: set({ q: '', sel: null, tab: 'vad', hlCol: k }) }));
  rows.forEach((r, i) => corpus.push({ name: r.name, where: 'Produkt · ' + r.cat, go: set({ q: '', sel: { r: i, c: 'name' }, lvl: 'prod', tab: 'vad', hiddenR: s.hiddenR.filter((x) => x !== i) }) }));
  D.cats.forEach((c) => corpus.push({ name: c, where: 'Vad visas › Produkter', go: set({ q: '', sel: null, tab: 'vad' }) }));
  [['Sidhuvud', 'head'], ['Sidnummer', 'num'], ['Linjer mellan raderna', 'lines']].forEach((x) => corpus.push({ name: x[0], where: 'Vad visas › På sidan', go: set({ q: '', sel: null, tab: 'vad' }) }));
  const hits = !qv ? [] : corpus.filter((c) => (c.name + ' ' + c.where).toLowerCase().includes(qv)).slice(0, 9);
  // menyn vid cellen
  let barLeft = 32; for (const k of keys) { if (sel && k === sel.c) break; barLeft += W(k); }
  const barTop = 28 + (s.parts.head || MODE !== 'A' ? 46 : 0) + 40 + (sel ? visIdx.indexOf(sel.r) : 0) * rowH;
  const barL = Math.max(8, Math.min(barLeft - 8, paperW - 330));
  const tabOn = 'background: #18181b; color: #fafaf7; border-color: #18181b;';
  const dockOn = 'background: #fafaf7; color: #18181b;';
  const fbOn = 'background: #3a3a40;';
  const pop = (name) => (e) => { stop(e); this.setState({ pop: s.pop === name ? null : name }); };
  const selIsImg = !!selCol && selCol.kind === 'img';
  return {
    cols: outCols, rows: outRows, stop,
    showHead: MODE !== 'A' || s.parts.head, showNum: MODE === 'A' && s.parts.num, isGrid, isTable: !isGrid, cards,
    gridSt: 'display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: ' + (s.dens === 'airy' ? 32 : s.dens === 'tight' ? 8 : 18) + 'px',
    partChips, partCount: partChips.filter((p) => p.on).length + ' av 3 här, 16 i appen',
    fg: ['info', 'prod', 'parts'].reduce((o, k) => { const open = !s.shut[k]; o[k] = { open, ar: 'display: inline-block; font-size: 10px; color: #5c5c64; transition: transform .15s; transform: rotate(' + (open ? 0 : -90) + 'deg)', t: (e) => { stop(e); this.setState({ shut: { ...s.shut, [k]: open } }); } }; return o; }, { }),
    tree, treeOpen: MODE === 'A' && s.tree && !qv, treeT: set({ tree: !s.tree }), treeArrowSt: 'display: inline-block; font-size: 12px; color: #5c5c64; transform: rotate(' + (s.tree ? 180 : 0) + 'deg)',
    crumbs, q: s.q, hasQ: !!qv, noQ: !qv, onQ: (e) => this.setState({ q: e && e.target ? e.target.value : '' }), clearQ: set({ q: '' }),
    hits, hitCount: hits.length ? hits.length + (hits.length === 9 ? '+' : '') : '0', noHits: !!qv && !hits.length,
    lvlField: lvl === 'field', lvlUp: lvl !== 'field', lvlScope,
    scOneSt: s.scope === 'one' ? 'background: #18181b; color: #fafaf7' : '', scAllSt: s.scope === 'all' ? 'background: #18181b; color: #fafaf7' : '',
    scOne: set({ scope: 'one' }), scAll: set({ scope: 'all' }), scAllLabel: 'Alla ' + visIdx.length + ' produkter',
    inhShow, inhText, inhCanReset: hereHas, inhResetLabel: parentOf[tgtLv] ? 'Följ ' + LVNAME[parentOf[tgtLv]] : 'Tillbaka till mallen',
    inhReset: (e) => { stop(e); if (!hereKey) return; const ov = { ...s.ov }; delete ov[hereKey]; this.setState({ ov }); },
    selIsImgA: !!selCol && selCol.kind === 'img' && lvl === 'field', selIsTextA: !!selCol && (selCol.kind !== 'img' || lvl !== 'field'),
    quickScope: s.scope === 'one' ? 'bara här' : 'alla ' + visIdx.length,
    barShow: MODE === 'A' && !!sel && !isGrid && !qv, barLabel: selRow && selCol ? (selRow.name + ' · ' + selCol.name).toUpperCase() : '',
    barPosA: 'position: absolute; z-index: 6; top: ' + (barTop - 44) + 'px; left: ' + barL + 'px; display: flex; align-items: center; gap: 2px; padding: 3px; background: #18181b; border-radius: 8px; box-shadow: 0 8px 24px rgba(24,24,27,.25)',
    popPosA: 'position: absolute; z-index: 6; top: ' + (barTop + rowH + 6) + 'px; left: ' + barL + 'px; width: 300px',
    popAVad: s.pop === 'avad', popAHur: s.pop === 'ahur',
    popVadA: (e) => { stop(e); this.setState({ pop: s.pop === 'avad' ? null : 'avad', tab: 'vad' }); },
    popHurA: (e) => { stop(e); this.setState({ pop: s.pop === 'ahur' ? null : 'ahur', tab: 'hur', lvl: 'field' }); },
    fbVadSt: s.pop === 'avad' ? fbOn : '', fbHurSt: s.pop === 'ahur' ? fbOn : '',
    moreInPanel: set({ pop: null, tab: 'hur' }),
    door, doorBack: set({ door: null, fold: false }), doorTitle: s.door ? DOORS[s.door] : '',
    dFarg: s.door === 'farg', dTyp: s.door === 'typ', dBild: s.door === 'bild', dLuft: s.door === 'luft',
    aHurDoor: hur && !sel && !!s.door, aHurFold: hur && (!!sel || !!s.door),
    foldT: set({ fold: !s.fold }), foldOpen: s.fold, foldRows: foldList.map((n) => ({ name: n, st: 'font-size: 12px; padding: 7px 4px; border-bottom: 1px solid #e3e3dd; ' + (n === s.hl ? 'color: #18181b; font-weight: 600; background: #fff7e0; box-shadow: inset 3px 0 0 #c9a227' : 'color: #3e3e46') })), foldCount: foldList.length + (s.fold ? ' till, visas' : ' till'),
    tableSt: 'border-collapse: collapse; table-layout: fixed; width: ' + tableW + 'px',
    paperSt: 'width: ' + paperW + 'px; box-sizing: border-box; margin: 0 auto; padding: 28px 32px 32px; position: relative; box-shadow: 0 1px 3px rgba(24,24,27,.12); background: ' + (dark ? '#18181b' : s.paperBg) + '; color: ' + ink,
    hasSel: !!sel, noSel: !sel, rowName: selRow ? selRow.name : '', colName: selCol ? selCol.name : '',
    selIsImg, selIsText: !!selCol && !selIsImg,
    scopeLine: !selCol ? '' : selIsImg ? 'Gäller alla produktbilder' : 'Gäller ' + selCol.name + ' på alla ' + visIdx.length + ' produkter',
    t, infoChips, catChips, hiddenRows, anyHiddenRows: hiddenRows.length > 0, selProducts, anySelProducts: selProducts.length > 0, addChips, anyAdd: addChips.length > 0,
    infoCount: s.order.length + ' av ' + D.all.length, prodCount: visIdx.length + ' av ' + rows.length,
    hideCol: (e) => { stop(e); if (!sel) return; change({ order: s.order.filter((x) => x !== sel.c), hiddenC: [...s.hiddenC, sel.c], sel: null }, 'Kolumnen ' + selCol.name + ' visas inte längre'); },
    hideRow: (e) => { stop(e); if (!sel) return; change({ hiddenR: [...s.hiddenR, sel.r], sel: null }, selRow.name + ' visas inte längre'); },
    undo: (e) => { stop(e); const h = s.history; if (!h.length) return; this.setState({ ...h[h.length - 1], history: h.slice(0, -1), toast: null }); },
    clear: () => this.setState({ sel: null, pop: null, lvl: 'field', hlCol: null, tree: false }),
    toast: !!s.toast, toastText: s.toast || '',
    tabVadSt: 'border-radius: 6px 0 0 6px;' + (s.tab === 'vad' ? tabOn : ''), tabHurSt: 'border-radius: 0 6px 6px 0; margin-left: -1px;' + (s.tab === 'hur' ? tabOn : ''),
    tabVad: set({ tab: 'vad' }), tabHur: set({ tab: 'hur' }),
    aVad: s.tab === 'vad', aHurRoot: s.tab === 'hur' && !sel && !s.door, aHurSel: s.tab === 'hur' && !!sel,
    barPos: 'position: absolute; z-index: 6; top: ' + (rowTop - 48) + 'px; left: ' + floatLeft + 'px; display: flex; align-items: center; gap: 2px; padding: 4px; background: #18181b; border-radius: 8px; box-shadow: 0 8px 24px rgba(24,24,27,.25)',
    popPos: 'position: absolute; z-index: 6; top: ' + (rowTop + rowH + 6) + 'px; left: ' + floatLeft + 'px; width: 320px',
    popAdd: !!sel && s.pop === 'add', popLook: !!sel && s.pop === 'look', popVad: !sel && s.pop === 'vad', popHur: !sel && s.pop === 'hur',
    popAddT: pop('add'), popLookT: pop('look'), popVadT: pop('vad'), popHurT: pop('hur'),
    fbAddSt: s.pop === 'add' ? fbOn : '', fbLookSt: s.pop === 'look' ? fbOn : '',
    dockVadSt: s.pop === 'vad' ? dockOn : '', dockHurSt: s.pop === 'hur' ? dockOn : '',
    edit, notEdit: !edit, editOn: set({ edit: true, sel: null }), editOff: set({ edit: false })
  };
}
}
"""

def page(title, body, mode):
    js = JS.replace('__MODE__', mode)
    assert '{{' not in js and '}}' not in js, 'dubbla klamrar i skriptet'
    return ("""<!doctype html>
<html lang="sv">
<head>
<meta charset="utf-8">
<title>""" + title + """</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>""" + CSS + """</style>
</helmet>
<div style="width: 1440px; height: 900px; box-sizing: border-box; background: #fafaf7; color: #18181b; font-family: 'Inter Tight', system-ui, sans-serif; display: flex; flex-direction: column; overflow: hidden">
""" + TOP + body + """
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":1440,"height":900}}'>""" + js + """</script>
</body>
</html>
""")

os.makedirs(OUT, exist_ok=True)
files = {
    'Inspektorn-A-2026-12-11.dc.html': page('Inspektorn A: två lägen', A, 'A'),
    'Inspektorn-B-2026-12-11.dc.html': page('Inspektorn B: verktygen vid handen', B, 'B'),
    'Inspektorn-C-2026-12-11.dc.html': page('Inspektorn C: katalogen är menyn', C, 'C'),
}
for name, html in files.items():
    open(os.path.join(OUT, name), 'w').write(html)
    print(name, len(html))
