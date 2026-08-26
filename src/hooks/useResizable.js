import { useState, useCallback, useRef, useEffect } from 'react';
import useUiPrefsStore from '../store/useUiPrefsStore';

// Panelkanten gör ALLT: klick fäller ihop, drag ändrar bredd.
//
// Calle 2026-08-26: "båda dessa linjer skulle kunna vara lika smala som den till
// vänster när man justerar bredden … fast om man bara klickar en gång på linjen
// så collapsar den istället, och finns kvar som tunn linje mot kanten så att man
// kan klicka på den för att förstora den igen, klicka på den eller klick-dra
// till önskad storlek."
//
// Mätt före bygget: vänstermenyn hade INGEN kollaps alls, Inspektorns hopfällda
// läge var en 92 px bred kolumn med en kort knapp högst upp (resten tom bakgrund
// — den vita spalten Calle pekade på), och VARKEN bredd eller läge sparades:
// allt nollställdes vid omladdning.
//
// 🔑 GRÄNSEN KLICK/DRAG ÄR EN GEST, INTE ETT LÄGE. Samma mousedown kan bli
// endera. Vi avgör i mouseup: rörde sig pekaren mindre än CLICK_SLOP och släpptes
// inom CLICK_MS är det ett klick (toggla), annars ett drag (bredd). Utan slopet
// blir varje klick ett 1-pixels-drag; utan tidsgränsen blir ett långt "vila på
// knappen"-tryck en toggle långt efter att användaren slutat mena det.

const CLICK_SLOP = 4;   // px pekaren får glida och ändå räknas som klick
const CLICK_MS = 300;   // längre än så är det ingen klickgest
const SNAP_MARGIN = 40; // drar man smalare än min − detta fälls panelen ihop

function readPanels() {
  return useUiPrefsStore.getState().editorPanels || {};
}

function writePanel(prefKey, patch) {
  const cur = readPanels();
  useUiPrefsStore.getState().setPref('editorPanels', { ...cur, ...patch });
}

/**
 * @param {object} opts
 * @param {string} [opts.prefKey] 'sidebar' | 'inspector' — sparar bredd + läge.
 *   Utan den beter sig hooken exakt som förut (lokal state, ingen kollaps).
 * @param {boolean} [opts.defaultOpen] startläge när inget är sparat.
 */
export default function useResizable({
  initial = 256, min = 200, max = 500, invert = false, prefKey = null, defaultOpen = true,
  onOpenChange = null,
} = {}) {
  const stored = prefKey ? readPanels() : null;
  const [width, setWidth] = useState(() => {
    const w = stored?.[`${prefKey}Width`];
    return typeof w === 'number' ? Math.min(max, Math.max(min, w)) : initial;
  });
  const [open, setOpenState] = useState(() => {
    const o = stored?.[`${prefKey}Open`];
    return typeof o === 'boolean' ? o : defaultOpen;
  });

  const dragging = useRef(false);
  const moved = useRef(false);
  const startX = useRef(0);
  const startWidth = useRef(0);
  const startTime = useRef(0);
  // Under ett drag ligger sanningen i refs: mousemove-lyssnaren är registrerad
  // en gång och skulle annars läsa en inaktuell `open` ur closuren.
  const openRef = useRef(open);
  openRef.current = open;
  // Panelen kan ha sin EGEN sanning om öppet/stängt (Inspektorn följer
  // selektionen tills användaren själv rör kanten). Hooken äger gesten, inte
  // beslutet — därför en callback i stället för att tvinga alla konsumenter att
  // läsa `open` härifrån.
  const notifyRef = useRef(onOpenChange);
  notifyRef.current = onOpenChange;

  const commit = useCallback((patch) => {
    if (prefKey) writePanel(prefKey, patch);
  }, [prefKey]);

  // `silent` är för den som SPEGLAR ett läge hit i stället för att ändra det:
  // Inspektorns auto-följning skriver hookens open när selektionen ändras, och
  // utan tystnaden hade den notisen tolkats som "användaren valde själv" — då
  // hade auto-läget slagits av vid första klicket i katalogen, för alltid.
  // `silent` är för den som SPEGLAR ett läge hit i stället för att ändra det:
  // Inspektorns auto-följning skriver hookens open när selektionen ändras. Den
  // varken notifierar ELLER sparar — annars hade ett automatiskt öppnande sett
  // ut som ett användarval på disk, och det sparade "hopfälld" hade skrivits
  // över redan innan sidan var färdigladdad (mätt: `inspectorOpen` gick
  // false → true av sig själv vid varje omladdning).
  const setOpen = useCallback((next, { silent = false } = {}) => {
    setOpenState(next);
    openRef.current = next;
    if (silent) return;
    commit({ [`${prefKey}Open`]: next });
    notifyRef.current?.(next);
  }, [commit, prefKey]);

  const toggle = useCallback(() => setOpen(!openRef.current), [setOpen]);

  const nudge = useCallback((delta) => {
    setWidth((w) => {
      const next = Math.min(max, Math.max(min, w + delta));
      commit({ [`${prefKey}Width`]: next });
      return next;
    });
    if (!openRef.current) setOpen(true);
  }, [min, max, commit, prefKey, setOpen]);

  const onMouseDown = useCallback((e) => {
    e.preventDefault();
    dragging.current = true;
    moved.current = false;
    startX.current = e.clientX;
    // Dras kanten medan panelen är hopfälld växer den från noll — annars
    // skulle greppet hoppa till min-bredden i första bildrutan.
    startWidth.current = openRef.current ? width : 0;
    startTime.current = Date.now();
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  }, [width]);

  useEffect(() => {
    function onMouseMove(e) {
      if (!dragging.current) return;
      const raw = (e.clientX - startX.current) * (invert ? -1 : 1);
      if (Math.abs(e.clientX - startX.current) > CLICK_SLOP) moved.current = true;
      if (!moved.current) return; // ännu inom klick-slopet: rör inte bredden
      const wanted = startWidth.current + raw;
      // Under min − marginal betyder "jag vill ha bort den", inte "smalare".
      if (wanted < min - SNAP_MARGIN) {
        if (openRef.current) { openRef.current = false; setOpenState(false); notifyRef.current?.(false); }
        return;
      }
      if (!openRef.current) { openRef.current = true; setOpenState(true); notifyRef.current?.(true); }
      setWidth(Math.min(max, Math.max(min, wanted)));
    }
    function onMouseUp() {
      if (!dragging.current) return;
      dragging.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      const quick = Date.now() - startTime.current <= CLICK_MS;
      if (!moved.current && quick) {
        // Ren klickgest → toggla. Läses ur ref:en, inte closuren.
        const next = !openRef.current;
        openRef.current = next;
        setOpenState(next);
        if (prefKey) writePanel(prefKey, { [`${prefKey}Open`]: next });
        notifyRef.current?.(next);
        return;
      }
      if (prefKey) {
        // Ett drag skriver BÅDA: bredden kan ha ändrats och panelen kan ha
        // snäppt ihop på vägen. Att spara bara den ena hade lämnat ett läge
        // som inte överlever en omladdning.
        setWidth((w) => { writePanel(prefKey, { [`${prefKey}Width`]: w, [`${prefKey}Open`]: openRef.current }); return w; });
      }
    }
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    return () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };
  }, [min, max, invert, prefKey]);

  return { width, open, setOpen, toggle, nudge, onMouseDown };
}
