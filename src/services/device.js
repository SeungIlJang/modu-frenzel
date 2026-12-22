// Replace these mock adapters with native implementations in the next development phase.
export async function playCue(){return {mock:true}}
export async function vibrate(ms=200){const n=globalThis.navigator;if(n?.userActivation?.hasBeenActive!==false)n?.vibrate?.(ms);return {mock:true}}
export async function openCamera(){return {mock:true}}
export async function scheduleReminder(){return {mock:true}}
export async function saveRecord(record){return {...record,mock:true}}
