export const COOLDOWN_MS = 12 * 60 * 1000

export const STAGES_BY_BOX = {
  Lv4:  ['Normal 1-1','Normal 1-2','Normal 1-3'],
  Lv5:  ['Normal 1-4','Normal 1-5','Normal 1-6','Normal 1-7'],
  Lv7:  ['Normal 1-8','Normal 1-9','Normal 2-1','Normal 2-2'],
  Lv15: ['Normal 2-3','Normal 2-4','Normal 2-5','Normal 2-6','Normal 2-7'],
  Lv20: ['Normal 2-8','Normal 2-9','Normal 3-1','Normal 3-2','Normal 3-3','Normal 3-4','Normal 3-5','Normal 3-6','Normal 3-7'],
  Lv30: ['Normal 3-8','Normal 3-9','Nightmare 1-1','Nightmare 1-2','Nightmare 1-3','Nightmare 1-4','Nightmare 1-5','Nightmare 1-6','Nightmare 1-7','Nightmare 1-8'],
  Lv40: ['Nightmare 1-9','Nightmare 2-1','Nightmare 2-2','Nightmare 2-3','Nightmare 2-4','Nightmare 2-5','Nightmare 2-6','Nightmare 2-7','Nightmare 2-8','Nightmare 2-9','Nightmare 3-1','Nightmare 3-2','Nightmare 3-3','Nightmare 3-4'],
  Lv50: ['Nightmare 3-5','Nightmare 3-6','Nightmare 3-7','Nightmare 3-8','Nightmare 3-9','Hell 1-1','Hell 1-2','Hell 1-3','Hell 1-4','Hell 1-5','Hell 1-6','Hell 1-7','Hell 1-8','Hell 1-9','Hell 2-1','Hell 2-2','Hell 2-3','Hell 2-4'],
  Lv55: ['Hell 2-5','Hell 2-6','Hell 2-7','Hell 2-8','Hell 2-9','Hell 3-1','Hell 3-2','Hell 3-3','Hell 3-4','Hell 3-5','Hell 3-6','Hell 3-7','Hell 3-8','Hell 3-9','Torment 1-1','Torment 1-2'],
  Lv80: ['Torment 1-3','Torment 1-4','Torment 1-5','Torment 1-6','Torment 1-7','Torment 1-8','Torment 1-9','Torment 2-1','Torment 2-2','Torment 2-3','Torment 2-4','Torment 2-5','Torment 2-6','Torment 2-7','Torment 2-8','Torment 2-9','Torment 3-1','Torment 3-2','Torment 3-3','Torment 3-4','Torment 3-5','Torment 3-6','Torment 3-7','Torment 3-8','Torment 3-9'],
}

export const BOX_LABELS = {
  Lv4:  'Stage Boss Box 4',
  Lv5:  'Stage Boss Box 5',
  Lv7:  'Stage Boss Box 7',
  Lv15: 'Stage Boss Box Lv15',
  Lv20: 'Stage Boss Box Lv20',
  Lv30: 'Stage Boss Box Lv30',
  Lv40: 'Stage Boss Box Lv40',
  Lv50: 'Stage Boss Box Lv50',
  Lv55: 'Stage Boss Box Lv55',
  Lv80: 'Stage Boss Box Lv80',
}

export const BOX_IDS = {
  Lv4:920011, Lv5:920051, Lv7:920101, Lv15:920151, Lv20:920201,
  Lv30:920301, Lv40:920401, Lv50:920501, Lv55:920551, Lv80:920801,
}

export const WIKI_ITEM_URLS = {
  Lv4:'stage-boss-box-4', Lv5:'stage-boss-box-5', Lv7:'stage-boss-box-7',
  Lv15:'stage-boss-box-lv15', Lv20:'stage-boss-box-lv20', Lv30:'stage-boss-box-lv30',
  Lv40:'stage-boss-box-lv40', Lv50:'stage-boss-box-lv50', Lv55:'stage-boss-box-lv55',
  Lv80:'stage-boss-box-lv80',
}

export const STAGE_TO_BOX = {}
for (const [box, stages] of Object.entries(STAGES_BY_BOX)) {
  for (const s of stages) STAGE_TO_BOX[s] = box
}

export function getDifficultyFromStage(stage) {
  if (stage.startsWith('Normal'))    return 'Normal'
  if (stage.startsWith('Nightmare')) return 'Nightmare'
  if (stage.startsWith('Hell'))      return 'Hell'
  if (stage.startsWith('Torment'))   return 'Torment'
  return ''
}

export function getBadgeClass(diff) {
  return { Normal: 'badge-normal', Nightmare: 'badge-nightmare', Hell: 'badge-hell', Torment: 'badge-torment' }[diff] || ''
}
