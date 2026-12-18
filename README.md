# Matomo TouchTooltips Plugin

## Description

On phones and tablets there is no mouse to hover with, so the tooltips in Matomo's visits log, visitor profile and real-time widget can't be opened: tapping a link follows it straight away, and tapping an icon does nothing.

TouchTooltips makes these tooltips work with touch:

* The first tap on a link or icon shows its tooltip, without following the link.
* A second tap on the same element follows the link or runs the action.
* Tapping anywhere else, or pressing Escape, closes the tooltip.

Mouse, pen and keyboard input work as before. Clicks from the keyboard and from assistive technology such as VoiceOver run the action straight away.

Only the tooltips of the visits log, visitor profile and real-time widget change. Other buttons in Matomo keep working with a single tap.

## Requirements

Matomo 6.

## Installation

Install it from the Matomo Marketplace, or download the zip from the GitHub releases, unpack it into `plugins/TouchTooltips` and activate it under *Administration → Plugins*.
