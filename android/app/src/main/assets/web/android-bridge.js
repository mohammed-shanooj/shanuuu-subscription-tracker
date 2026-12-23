// Compatibility adapter for the original V1.5 UI. Only the local main frame may invoke it.
(() => {
  if (!window.AndroidBridge || window.top !== window.self) return;
  const names = ["scanPhotos","savePlans","shareFile","startTrial","syncReminders","openSettings","requestNotifications","testNotification","trackerAuth","contactSupport","settingsAction"];
  const handlers = Object.create(null);
  for (const name of names) handlers[name] = Object.freeze({postMessage: body => window.AndroidBridge.postMessage(JSON.stringify({name, body}))});
  Object.defineProperty(window,"webkit",{value:Object.freeze({messageHandlers:Object.freeze(handlers)}),configurable:true});
})();
