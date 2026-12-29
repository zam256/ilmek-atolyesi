import { KnotGuide } from './KnotGuide';
import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import {
  Check, ChevronsDown, ChevronRight, Save,
  Download,
  FolderKanban,
  Moon,
  Redo2,
  Ruler,
  Sun,
  Undo2,
} from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';
import type { PatternType } from '../../types/bracelet';
import { ThemedSelect, type ThemedSelectOption } from '../ui/ThemedSelect';

const PATTERN_TYPE_OPTIONS: ReadonlyArray<ThemedSelectOption<PatternType>> = [
  { value: 'alpha', label: 'Alpha', description: 'Piksel & yazı deseni', accent: 'amber' },
  { value: 'normal', label: 'Normal', description: 'Klasik düğüm örgüsü', accent: 'petrol' },
];

export type PrimaryWorkspaceId = 'home' | 'studio' | 'preview' | 'sizing' | 'photo' | 'generator';

interface TopBarProps {
  /** Underlying workspace kept mounted while Kütüphane or Dışa Aktar overlay is open */
  activeWorkspace?: PrimaryWorkspaceId;
}

const steps = [
  ['home','Desen seç'], ['studio','Düzenle'], ['preview','Örmeye başla'],
] as const;

export function TopBar({activeWorkspace = 'home'}: TopBarProps) {
  const go = useProjectStore(s => s.setActiveTab);
  const tab = useProjectStore(s => s.activeTab);
  const theme = useProjectStore(s => s.theme);
  const toggle = useProjectStore(s => s.toggleTheme);
  const stage = activeWorkspace === 'preview' ? 2 : ['studio','sizing'].includes(activeWorkspace) ? 1 : 0;
  return <header className="flow-header">
    <button className="brand" onClick={() => go('home')}><ChevronsDown/>İlmek Atölyesi</button>
    <nav aria-label="Bileklik adımları">
      {steps.map(([key,label],i) => <button key={key} aria-current={i === stage ? 'step' : undefined}
        onClick={() => go(key)}>
        <b>{i < stage ? <Check size={15}/> : i+1}</b>{label}
        {i < 2 && <ChevronRight size={15}/>}
      </button>)}
    </nav>
    <div className="flex items-center gap-2">
      <button className="flow-btn" aria-expanded={tab === 'library'} title="Projeler (4)" onClick={() => go(tab === 'library' ? activeWorkspace : 'library')}>
        <FolderKanban size={16}/>Projeler</button>
      <button className="flow-btn export-btn" aria-expanded={tab === 'export'} title="Dışa aktar (5)" onClick={() => go(tab === 'export' ? activeWorkspace : 'export')}>
        <Download size={16}/>Dışa aktar</button>
      <KnotGuide/>
      <button className="flow-btn" title={theme === 'dark' ? 'Açık tema' : 'Koyu tema'} onClick={toggle}>
        {theme === 'dark' ? <Sun size={16}/> : <Moon size={16}/>}</button>
    </div>
  </header>;
}

export function ProjectBar() {
  const title = useProjectStore(s => s.project.title);
  const mode = useProjectStore(s => s.project.patternType);
  const setTitle = useProjectStore(s => s.setProjectTitle);
  const setMode = useProjectStore(s => s.setPatternType);
  const go = useProjectStore(s => s.setActiveTab);
  const dirty = useProjectStore(s => s.isDirty);
  const status = useProjectStore(s => s.saveStatus);
  const isSaved = useProjectStore(s => s.projectsList.some(p => p.id === s.project.id));
  const save = useProjectStore(s => s.saveNow);
  const needsSave = !isSaved || dirty;
  const [draft,setDraft] = useState(title);
  useEffect(() => setDraft(title), [title]);
  const canUndo = useStore(useProjectStore.temporal, s => !!s.pastStates.length);
  const canRedo = useStore(useProjectStore.temporal, s => !!s.futureStates.length);
  return <div className="project-bar">
    <input aria-label="Proje adı" value={draft} onChange={e => setDraft(e.target.value)}
      onBlur={() => {
        if (draft.trim() && draft.trim() !== title) setTitle(draft.trim());
        else setDraft(title);
      }}
      onKeyDown={e => {
        if(e.key === 'Enter') e.currentTarget.blur();
        if(e.key === 'Escape') setDraft(title);
      }}/>
    <ThemedSelect<PatternType>
      ariaLabel="Desen türü"
      value={mode}
      options={PATTERN_TYPE_OPTIONS}
      onChange={setMode}
    />
    <button title="Geri al (Ctrl+Z)" disabled={!canUndo} onClick={() => useProjectStore.temporal.getState().undo()}><Undo2/></button>
    <button title="Yinele (Ctrl+Y)" disabled={!canRedo} onClick={() => useProjectStore.temporal.getState().redo()}><Redo2/></button>
    <button
      title="Şimdi kaydet"
      className={status === 'error' ? 'save-btn is-error' : needsSave ? 'save-btn is-unsaved' : 'save-btn is-saved'}
      onClick={() => void save()}
    >
      <Save/>{status === 'error' ? 'Kayıt hatası' : status === 'saving' ? 'Kaydediliyor' : needsSave ? 'Kaydet' : 'Kaydedildi'}
    </button>
    <button className="ml-auto" onClick={() => go('sizing')}><Ruler/>Bilek ve kesim</button>
  </div>;
}
