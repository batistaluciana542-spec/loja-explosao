const TOOLS=Object.freeze({memory:{permission:"read",risk:"low"},research:{permission:"research",risk:"medium"},web:{permission:"research",risk:"medium"},write:{permission:"write",risk:"high"},execute:{permission:"execute",risk:"high"}});
export function canEnable(tool,permissions={}){const t=TOOLS[tool];return Boolean(t&&(permissions[t.permission]||permissions.admin))}
export function catalog(){return TOOLS}
