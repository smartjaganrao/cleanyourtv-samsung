/**
 * CleanHub TV - Real TV inputs
 * Lists the inputs the TV reports and shows the chosen one full screen inside the app.
 */

const InputViewer = {
    isOpen: false,
    sources: [],

    isSupported: function() {
        return !!(window.tizen && tizen.systeminfo && tizen.tvwindow);
    },

    // callback receives [{ source, title, label }], HDMI ports first
    list: function(callback) {
        const self = this;
        if (!this.isSupported()) {
            callback([]);
            return;
        }
        tizen.systeminfo.getPropertyValue('VIDEOSOURCE', function(info) {
            const describe = function(connected) {
                return function(source) {
                    const isTuner = source.type === 'TV';
                    const port = isTuner ? 'TV' : source.type + ' ' + source.number;
                    return {
                        source: source,
                        title: source.editName ? source.editName + ' (' + port + ')' : port,
                        label: isTuner ? 'Antenna / Cable' : (connected ? 'Connected' : 'No device detected')
                    };
                };
            };
            self.sources = info.connected.map(describe(true))
                .concat(info.disconnected.map(describe(false)))
                .sort(function(a, b) {
                    return (a.source.type === 'TV') - (b.source.type === 'TV') ||
                        a.source.type.localeCompare(b.source.type) ||
                        a.source.number - b.source.number;
                });
            callback(self.sources);
        }, function(err) {
            console.error('[InputViewer] Could not read inputs:', err);
            callback([]);
        });
    },

    open: function(source, onSuccess, onError) {
        const self = this;
        const fail = function(err) {
            console.error('[InputViewer] Could not open input:', err);
            self.close();
            if (onError) onError(err);
        };
        try {
            tizen.tvwindow.setSource(source, function() {
                try {
                    tizen.tvwindow.show(function() {
                        self.isOpen = true;
                        self.setTvScreenSaver(false);
                        if (onSuccess) onSuccess();
                    }, fail, ['0px', '0px', '1920px', '1080px'], 'MAIN');
                } catch (e) {
                    fail(e);
                }
            }, fail, 'MAIN');
        } catch (e) {
            fail(e);
        }
    },

    close: function() {
        this.isOpen = false;
        this.setTvScreenSaver(true);
        try {
            tizen.tvwindow.hide(function() {}, function(err) {
                console.error('[InputViewer] Could not hide input:', err);
            }, 'MAIN');
        } catch (e) {
            console.error('[InputViewer] Could not hide input:', e);
        }
    },

    // The TV counts an HDMI picture inside an app as idle, so its screensaver would cover it
    setTvScreenSaver: function(enabled) {
        try {
            const state = webapis.appcommon.AppCommonScreenSaverState;
            webapis.appcommon.setScreenSaver(enabled ? state.SCREEN_SAVER_ON : state.SCREEN_SAVER_OFF);
        } catch (e) {
            console.warn('[InputViewer] Screensaver control unavailable:', e);
        }
    },

    handleKeyDown: function(e) {
        if (e.keyCode === 10009 || e.keyCode === 27) this.close();
        e.preventDefault();
        return true;
    }
};

document.addEventListener('visibilitychange', function() {
    if (document.hidden && InputViewer.isOpen) InputViewer.close();
});

window.InputViewer = InputViewer;
