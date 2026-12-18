/**
 * TouchTooltips – tap to show Matomo tooltips on touch devices.
 *
 * First tap on an element with a tooltip shows the tooltip and blocks the
 * element's action. A second tap on the same element runs the action.
 * Tapping anywhere else closes the tooltip. Mouse, pen and keyboard input
 * are not changed.
 *
 * Only the tooltips of the Live plugin (visits log, visitor profile and
 * real-time widget) are handled. Matomo attaches the tooltip widget to every
 * dashboard widget too, and changing those would make every button with a
 * title need two taps.
 *
 * @license GPL v3 or later
 */
(function (window, document) {
    'use strict';

    var $ = window.jQuery;

    if (!$ || !$.ui || !$.ui.tooltip || !window.PointerEvent) {
        return;
    }

    var lastPointerType = null;
    var armed = null; // { el: HTMLElement, host: HTMLElement }

    function isTouch() {
        return lastPointerType === 'touch';
    }

    function getInstance(node) {
        try {
            return $(node).tooltip('instance');
        } catch (e) {
            return undefined;
        }
    }

    /**
     * Tooltip hosts set up by the Live plugin: the real-time widget list
     * (#visitsLive), its visits (li.visit) and initializeVisitorActions()
     * in the visits log and visitor profile.
     */
    function isLiveHost(host, instance) {
        return host.id === 'visitsLive'
            || String(instance.options.items).indexOf('visitorLogIconWithDetails') !== -1;
    }

    function hasTooltipContent($target) {
        return !!(
            $target.attr('title')
            || $target.data('ui-tooltip-title')
            || $target.data('ui-tooltip-id')
            || $target.hasClass('visitorLogIconWithDetails')
        );
    }

    function isOpen(found) {
        var id = $(found.el).data('ui-tooltip-id');
        return !!(id && document.getElementById(id));
    }

    /**
     * Find the element whose tooltip a tap on `node` would show, and the
     * element the jQuery UI tooltip widget is attached to.
     */
    function findTooltip(node) {
        for (var host = node; host && host.nodeType === 1; host = host.parentElement) {
            var instance = getInstance(host);

            if (!instance || instance.options.disabled || !isLiveHost(host, instance)) {
                continue;
            }

            var $target = $(node).closest(instance.options.items, host);

            if (!$target.length) {
                // Already open (e.g. from focus): jQuery UI has removed the title.
                $target = $(node).closest('[aria-describedby]', host).filter(function () {
                    return !!$(this).data('ui-tooltip-id');
                }).first();
            }

            if (!$target.length && $(host).is(instance.options.items)) {
                $target = $(host); // tooltip attached to the element itself
            }

            if ($target.length && hasTooltipContent($target)) {
                return { el: $target[0], host: host };
            }
        }

        return null;
    }

    function close(found) {
        if (!getInstance(found.host)) {
            return; // widget was destroyed, e.g. after a real-time refresh
        }

        var event = $.Event('mouseleave');
        event.target = event.currentTarget = found.el;
        $(found.host).tooltip('close', event);
    }

    function closeArmed() {
        if (armed) {
            var current = armed;
            armed = null;
            close(current);
        }
    }

    function openTooltip(found, tapEvent) {
        var $host = $(found.host);
        var show = $host.tooltip('option', 'show');

        // If focus already started opening it (with a delay), start over.
        if ($(found.el).data('ui-tooltip-id')) {
            close(found);
        }

        var event = $.Event('mouseover');
        event.target = event.currentTarget = found.el;
        event.pageX = tapEvent.pageX;
        event.pageY = tapEvent.pageY;

        $host.tooltip('option', 'show', false); // no hover delay on tap
        $host.tooltip('open', event);
        $host.tooltip('option', 'show', show);

        // With `track: true` jQuery UI only positions the tooltip on mousemove,
        // which a tap never sends. Matomo's CSS keeps tooltips at -28000px
        // until then, so place it at the tap point here.
        var id = $(found.el).data('ui-tooltip-id');
        var $tooltip = id ? $(document.getElementById(id)) : $();

        if ($tooltip.length) {
            $tooltip.position($.extend({}, $host.tooltip('option', 'position'), { of: event }));
        }
    }

    function trackPointer(event) {
        lastPointerType = event.pointerType;
    }

    document.addEventListener('pointerover', trackPointer, true);

    document.addEventListener('pointerdown', function (event) {
        trackPointer(event);

        if (!isTouch() || !armed) {
            return;
        }

        var inArmed = armed.el.isConnected && armed.el.contains(event.target);
        var inTooltip = $(event.target).closest('.ui-tooltip').length > 0;

        if (!inArmed && !inTooltip) {
            closeArmed();
        }
    }, true);

    // Stop the emulated mouseover from opening the tooltip with its hover
    // delay. The click handler below opens it instead.
    document.addEventListener('mouseover', function (event) {
        if (isTouch() && findTooltip(event.target)) {
            event.stopImmediatePropagation();
        }
    }, true);

    document.addEventListener('click', function (event) {
        // detail is 0 for clicks from the keyboard, assistive technology and
        // scripts. Those run the action straight away.
        if (!isTouch() || event.detail === 0) {
            return;
        }

        var found;

        try {
            found = findTooltip(event.target);
        } catch (e) {
            return; // never block a click because of an error here
        }

        if (!found) {
            return;
        }

        if (armed && armed.el === found.el && armed.el.isConnected && isOpen(armed)) {
            armed = null; // second tap while the tooltip shows: let the action run
            return;
        }

        event.preventDefault();
        event.stopImmediatePropagation();

        closeArmed();
        openTooltip(found, event);
        armed = found;
    }, true);

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
            closeArmed();
        }
    }, true);
})(window, document);
