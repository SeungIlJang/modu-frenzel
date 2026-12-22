// Every training session passes through the pre-start safety screen.
export function startTraining(router,to){router.push('/safety/start?to='+encodeURIComponent(to))}
