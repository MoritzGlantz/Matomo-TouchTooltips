<?php

/**
 * TouchTooltips – tap to show Matomo tooltips on touch devices.
 *
 * @license GPL v3 or later
 */

namespace Piwik\Plugins\TouchTooltips;

class TouchTooltips extends \Piwik\Plugin
{
    public function registerEvents()
    {
        return [
            'AssetManager.getJavaScriptFiles' => 'getJsFiles',
            'AssetManager.getStylesheetFiles' => 'getStylesheetFiles',
        ];
    }

    public function getJsFiles(&$jsFiles)
    {
        $jsFiles[] = 'plugins/TouchTooltips/javascripts/touchTooltips.js';
    }

    public function getStylesheetFiles(&$stylesheets)
    {
        $stylesheets[] = 'plugins/TouchTooltips/stylesheets/touchTooltips.less';
    }
}
