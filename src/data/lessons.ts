export interface LessonDef {
  id: string
  unit: number
  title: string
  description: string
  targetKeys: string[]
  prompt: string
  minAccuracy: number
}

export const LESSONS: LessonDef[] = [
  { id: '1-1', unit: 1, title: 'Home Row Anchor', description: 'F J D K S L A ; G H', targetKeys: ['f','j','d','k','s','l','a',';','g','h'], prompt: 'ff jj dd kk ss ll aa ;; fg jh fj dk sl a; asdf jkl; fjfj dkdk slsl a;a; ghgh', minAccuracy: 96 },
  { id: '1-2', unit: 1, title: 'Home Row Words', description: 'Build rhythm on home row.', targetKeys: ['a','s','d','f','g','h','j','k','l'], prompt: 'sad lad fad had jag gas lag gal hal ask fall dash hall shall flask glass salad', minAccuracy: 96 },
  { id: '2-1', unit: 2, title: 'Top Row Reach', description: 'E I R U T Y W O Q P', targetKeys: ['e','i','r','u','t','y','w','o','q','p'], prompt: 'we are quiet your type writer power quite route tyre wire poet pure tower', minAccuracy: 96 },
  { id: '3-1', unit: 3, title: 'Bottom Row Reach', description: 'V M C N X , Z . B /', targetKeys: ['v','m','c','n','x',',','z','.','b','/'], prompt: 'man can van mix zen ban cab men vim box, move. name, zinc. calm vibe.', minAccuracy: 96 },
  { id: '4-1', unit: 4, title: 'Shift & Capitals', description: 'Opposite-hand shift practice.', targetKeys: ['Shift'], prompt: 'Alice Bob Cara Dan Eve Fiona Greg Hannah Ian Jane Ken Lara Mike Nora Owen', minAccuracy: 96 },
  { id: '5-1', unit: 5, title: 'Bigrams & Punctuation', description: 'Common pairs and punctuation.', targetKeys: ['t','h','e','r',',','.'], prompt: 'the there then their, other rather. these three, there. the other there.', minAccuracy: 96 },
  { id: '6-1', unit: 6, title: 'Numbers Row', description: 'Digits and symbols.', targetKeys: ['1','2','3','4','5','6','7','8','9','0'], prompt: '12 34 56 78 90 123 456 789 2026 100 42 7 19 83 55', minAccuracy: 95 },
  { id: '7-1', unit: 7, title: 'Code Syntax', description: 'Brackets and symbols.', targetKeys: ['{','}','(',')','[',']','=','>'], prompt: 'const x = (a) => { return [a, { ok: true }]; }; fn(a !== b)', minAccuracy: 94 },
  { id: '8-1', unit: 8, title: 'Prose Transfer', description: 'Real sentence flow.', targetKeys: [], prompt: 'Typing well is less about speed at first and more about calm rhythm. Accuracy builds confidence, and confidence brings speed.', minAccuracy: 96 },
]
