// A one-shot hand-off from the Home screen to Explore: "start this lesson straight away". Home sets the request, opens
// Explore (which mounts a fresh screen), and the new Explore takes it once on mount. Not a hook: no re-render needed.
let pending = "";
export function setExploreStartTask(task: string) { pending = task; }
export function takeExploreStartTask() { const task = pending; pending = ""; return task; }
