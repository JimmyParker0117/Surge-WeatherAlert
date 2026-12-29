// WeatherAlert refresh bridge — optional iOS 27 Shortcuts trigger.
(() => {
  try {
    $notification.post("天气刷新触发", "Scripting", "WeatherAlert.Refresh", {
      sound: false,
      "auto-dismiss": true
    });
    console.log("WeatherAlert.Refresh: trigger notification requested");
  } catch (error) {
    console.log("WeatherAlert.Refresh: " + String(error));
  } finally {
    $done();
  }
})();
