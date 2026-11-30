# myVAILLANT

Control Vaillant boilers and heat pumps through the myVAILLANT cloud.

## Installation

Open **Integrations** in Gladys, then the external integrations store. Search for **myVAILLANT** and click **Install**. Wait for the container to start.

## Configuration

Fill in the **Configuration** tab: your myVAILLANT **username** and **password** (the account of the myVAILLANT app), the **brand**, the **country** of the account and the **refresh interval** (60 s minimum, 300 s by default). Use the **Test the connection** button, then start a scan in Gladys to add the devices. Two-factor login is not supported.

## Devices

For each system of the account: a **system** device (outdoor temperature, water pressure), one device per **heating zone** (room temperature, heating activity, target temperature you can set) and one **hot water** device (tank temperature, target temperature).

## Scenes and dashboards

**Triggers**: _Heating started or stopped_ (per zone, filter on the state) and _Low water pressure_ (below 1 bar). **Actions**: _Set a target temperature_ (zone or hot water, result: applied temperature) and _Refresh the data_. **Widget**: _Heating overview_ with outdoor, hot water and zone temperatures, what is heating, and a refresh button. On a zone following its time program, a new target is a temporary override of a few hours.

## Good to know

The integration needs the Internet: it talks to the Vaillant cloud, which has no official public API. It follows the open-source myPyllant library and may break if Vaillant changes the service. Your password stays in Gladys and is never logged.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-myvaillant/issues).
