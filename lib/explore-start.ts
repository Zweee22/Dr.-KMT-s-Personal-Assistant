// A one-shot hand-off from the Home screen to Explore: "start this lesson straight away". Home sets the request, opens
// Explore (which mounts a fresh screen), and the new Explore takes it once on mount. Not a hook: no re-render needed.
// A lesson shared by the caregiver also carries its share id, so Explore opens that exact (possibly private) edition.
let pending = "";
let pendingShare = "";
export function setExploreStartTask(task: string, shareId = "") { pending = task; pendingShare = shareId; }
export function takeExploreStartTask() { const task = pending; pending = ""; return task; }
export function takeExploreStartShare() { const id = pendingShare; pendingShare = ""; return id; }
