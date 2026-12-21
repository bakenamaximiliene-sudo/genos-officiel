package expo.modules.genoswidgetpin

import android.appwidget.AppWidgetManager
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class GenosWidgetPinModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("GenosWidgetPin")

    Function("requestPin") {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return@Function false
      val context = appContext.reactContext ?: return@Function false
      val manager = AppWidgetManager.getInstance(context)
      val provider = manager.installedProviders.firstOrNull {
        it.provider.packageName == context.packageName &&
          it.provider.className.contains("GenosHomeWidget")
      } ?: return@Function false
      manager.requestPinAppWidget(provider.provider, null, null)
    }
  }
}
