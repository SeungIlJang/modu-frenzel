import frenzel from '../data/frenzel-steps.json'
export const getSteps=()=>frenzel.steps
export const getStep=(number)=>frenzel.steps.find(s=>s.number===Number(number))
