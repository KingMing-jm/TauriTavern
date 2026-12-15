export function installNodePluginApi(api, context) {
    api.nodePlugins = Object.freeze({
        status: () => context.safeInvoke('node_plugin_status'),
        start: () => context.safeInvoke('start_node_plugins'),
        stop: () => context.safeInvoke('stop_node_plugins'),
        async restart() {
            await context.safeInvoke('stop_node_plugins');
            return context.safeInvoke('start_node_plugins');
        },
    });
}
