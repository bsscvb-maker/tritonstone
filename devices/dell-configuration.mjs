export const dellSummary = {
  'Model': 'Dell OptiPlex 3080 Micro',
  'Service tag': '7FM6WC3',
  'Express service code': '16181742387',
  'Processor': 'Intel Core i5-10500T, 6 cores, 12 threads, 2.3–3.8 GHz, 12 MB cache, 35 W',
  'Factory memory': '8 GB DDR4, 1 × 8 GB, part HYXPX',
  'Factory storage': '256 GB Toshiba BG4 PCIe SSD, part FWJTG; no second HDD',
  'Factory wireless': 'No Wi-Fi / Bluetooth card supplied (R2WTD)',
  'Factory adapter': '65 W Liteon, 4.5 mm barrel connector, part MGJN9',
  'Factory power cord': 'US 110 V, 6 ft, 3-wire, part K2490',
  'Factory OS': 'Windows 10 Pro 64-bit; English/French/Spanish installation components',
  'Factory speaker': 'Internal speaker assembly VWX60',
  'Factory cooling': '35 W heatsink/blower W77JN; SSD thermal plate 29GP9',
  'Factory peripherals': 'Keyboard, mouse and stand omitted'
};

const manualRoot = 'https://www.dell.com/support/manuals/en-us/optiplex-3080-micro/optiplex3080_micro_specs/';
const sections = [
  ['USB and external connections', 'ports-and-connectors?guid=guid-8cecb1fe-2dec-44f4-9c25-a771c75b8d8b&lang=en-us', [
    ['USB ports', '6 total USB-A: 2 front USB 3.2 Gen 1; 2 rear USB 3.2 Gen 1; 2 rear USB 2.0, including Smart Power On'],
    ['Display connections', 'Rear HDMI 1.4 and DisplayPort 1.4'],
    ['Audio connections', 'Front headset jack and line-out / retaskable line-in'],
    ['Other connectors', 'Rear Gigabit RJ-45 Ethernet and 4.5 mm power input; Kensington security slot'],
    ['Optional connections', 'Third video / serial / PS2 connection and SMA antenna connectors depend on ordered configuration. Installation on this unit is unverified.'],
    ['Memory card reader', 'Unsupported']
  ]],
  ['Power and battery', 'power-adapter?guid=guid-0ac35263-1ccc-4d6b-b667-55bf6f3aa185&lang=en-us', [
    ['Adapter output', '19.5 V DC, 3.34 A, 65 W maximum rating'],
    ['Adapter input', '100–240 V AC, 50–60 Hz, maximum 1.5 A'],
    ['Adapter temperatures', 'Operating 0–40°C; storage −40–70°C'],
    ['Power consumption', '65 W is the adapter rating. Actual consumption varies with workload and attached devices.'],
    ['Battery', 'System board has a coin-cell battery. Dell’s captured service-tag parts list does not identify its replacement part or chemistry. Verify the installed battery before ordering.'],
    ['Operating power', 'External AC adapter supplies the computer; the coin cell retains clock / firmware settings.']
  ]],
  ['Memory and expansion', 'memory?guid=guid-f806e6f5-3400-4366-90f0-4ca5c3361116&lang=en-us', [
    ['Memory slots', '2 DDR4 SODIMM slots; factory record lists one installed module'],
    ['Memory capacity', '4–64 GB, with 4 / 8 / 16 / 32 GB modules'],
    ['Memory speed', '2666 MHz for this i5 platform; factory module description uses 2667'],
    ['Supported combinations', '1×4, 2×4, 1×8, 2×8, 1×16, 2×16, 1×32, 2×32 GB'],
    ['Matched modules', 'Dell recommends matching size, speed and technology for paired operation']
  ]],
  ['Networking', 'communications?guid=guid-25120817-dddf-4aed-baf6-cd32f9074c86&lang=en-us', [
    ['Ethernet controller', 'Realtek RTL8111HSD-CG, 10/100/1000 Mbps'],
    ['Wireless installed at factory', 'None'],
    ['Platform wireless options', 'Qualcomm QCA61x4A, Intel AX200 or Intel 3165; optional cards with 2.4 / 5 GHz support'],
    ['Platform Bluetooth options', 'QCA61x4A 5.0; AX200 5.1; Intel 3165 4.2. These describe optional modules, not this factory build.']
  ]],
  ['Storage options', 'storage?guid=guid-6dd90062-b4b7-4476-96c5-8d6b318fcd83&lang=en-us', [
    ['Internal slots', '1 SATA connection for a 2.5-inch drive; 1 M.2 SSD connection supporting 2230 / 2280; separate M.2 2230 wireless slot'],
    ['Platform drive capacities', 'SATA 5400 RPM up to 2 TB; SATA 7200 RPM up to 1 TB; 500 GB self-encrypting SATA option'],
    ['Platform SSD options', 'PCIe Gen 3 x4 NVMe: 2230 Class 35 up to 512 GB; 2280 Class 40 up to 2 TB; self-encrypting 2280 up to 1 TB'],
    ['Other storage option', '32 GB Optane with 512 GB SSD'],
    ['Primary drive', 'M.2 SSD when fitted; otherwise SATA drive']
  ]],
  ['Graphics and audio', 'audio-and-speaker?guid=guid-dcebbeae-f1e3-4418-8697-a69da85d428a&lang=en-us', [
    ['Graphics', 'Intel UHD Graphics 630 with shared system memory, as specified for i5-10500T in Dell’s processor table'],
    ['Audio controller', 'Realtek ALC3246, 4-channel HD audio, 24-bit DAC / ADC, Intel HDA interface'],
    ['Internal speaker', 'Factory speaker supplied; platform amplifier 2 W Class D, 2 W average / 2.5 W peak'],
    ['Built-in microphone / subwoofer', 'Unsupported']
  ]],
  ['Chassis and system board', 'chipset?guid=guid-a9cbd1bf-175c-420a-b47d-4228a9342322&lang=en-us', [
    ['Chipset', 'Intel B460; PCIe through Gen 3; 64-bit single-channel DRAM bus'],
    ['Firmware storage', '32 MB SPI flash; discrete TPM 2.0 / firmware TPM platform capability'],
    ['Regulatory identification', 'D14U / D14U002'],
    ['Dimensions', '182 × 36 × 178.56 mm; platform weight 1.16–1.28 kg, depending on configuration'],
    ['Board connections', 'WLAN, SSD, SATA HDD, CPU fan, internal speaker, memory, optional video / serial, intrusion switch and coin cell'],
    ['Access keys', 'F2 for BIOS setup; F12 for one-time boot options']
  ]],
  ['Operating environment', 'computer-environment?guid=guid-529c89fc-6ebd-43bb-ad12-cf726343eb83&lang=en-us', [
    ['Temperature', 'Operating 10–35°C; storage −40–65°C'],
    ['Humidity', 'Operating 20–80%; storage 5–95%, non-condensing'],
    ['Altitude', 'Operating up to 3,048 m; storage up to 10,668 m'],
    ['Vibration', 'Operating 0.26 GRMS; storage 1.37 GRMS, 5–350 Hz'],
    ['Air quality', 'G1 airborne contaminant classification']
  ]],
  ['Service and current configuration', '', [
    ['Warranty / coverage dates', 'Dell’s public page displayed the warranty heading without coverage dates. Exact entitlement and shipping date remain unavailable in this capture.'],
    ['Current hardware', 'Dell’s factory record is a shipment snapshot. Installed RAM, storage, BIOS version and later upgrades require device inspection.'],
    ['Factory software entries', 'Complete Dell entries, including provisioning, operating-system, application and driver component identifiers, are preserved below.'],
    ['Documentation', 'Dell setup/specifications, service manual, regulatory resources and repair guides are available through the source links.']
  ]]
];

export function openDellConfiguration(node, ui) {
  const dialog = node('dialog', '', 'dell-configuration');
  const close = node('button', 'Close');
  const print = node('button', 'Print configuration');
  print.onclick = () => window.print();
  close.onclick = () => dialog.close();
  dialog.addEventListener('close', () => dialog.remove());
  const actions = node('div', '', 'mdl-actions');
  actions.append(print, close);
  dialog.append(actions, node('h1', 'Dell OptiPlex 3080 Micro'), node('p', 'Service tag 7FM6WC3 · Express service code 16181742387 · Checked December 15, 2026'));
  dialog.append(node('p', 'Factory-installed components and model specifications are labeled below. Current installed hardware has not been inspected.'));
  const addTable = (heading, rows, source) => {
    const section = node('section', '', 'it-panel');
    section.append(node('h2', heading));
    const table = node('table');
    for (const [label, value] of rows) {
      const row = node('tr');
      const cell = node('th', label);
      cell.scope = 'row';
      row.append(cell, node('td', value));
      table.append(row);
    }
    section.append(table);
    if (source) {
      const link = node('a', 'Dell source');
      link.href = source;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      section.append(link);
    }
    dialog.append(section);
  };
  const support = 'https://www.dell.com/support/home/en-us/product-support/servicetag/7FM6WC3/overview';
  addTable('Factory configuration', Object.entries(dellSummary), support);
  for (const [heading, path, rows] of sections) addTable(heading, rows, path ? manualRoot + path : support);
  const parts = node('section', '', 'it-panel');
  parts.append(node('h2', 'Complete Dell factory parts record'));
  const status = node('p', 'Loading Dell parts record…');
  parts.append(status);
  dialog.append(parts);
  const links = node('p');
  for (const [label, href] of [
    ['Dell support', support],
    ['Setup and specifications', 'https://dl.dell.com/content/manual40950501-optiplex-3080-micro-setup-and-specifications.pdf?language=en-us'],
    ['Manuals and repair guides', 'https://www.dell.com/support/product-details/en-us/servicetag/7FM6WC3/resources/manuals']
  ]) {
    const a = node('a', label);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    links.append(a, document.createTextNode(' · '));
  }
  dialog.append(links);
  ui.append(dialog);
  dialog.showModal();
  fetch(new URL('./dell-7FM6WC3.json', import.meta.url))
    .then(response => {
      if (!response.ok) throw Error('Dell parts record could not load.');
      return response.json();
    })
    .then(data => {
      status.remove();
      const groups = data.factoryText.split(/\n(?=[A-Z0-9]{5} : )/).slice(1);
      for (const text of groups) {
        const lines = text.split('\n');
        const details = node('details');
        details.append(node('summary', lines.shift()));
        const start = lines.indexOf('Quantity') + 1;
        const table = node('table');
        const head = node('tr');
        for (const label of ['Part number', 'Dell description', 'Quantity']) head.append(node('th', label));
        table.append(head);
        for (let i = start; i + 2 < lines.length; i += 3) {
          const row = node('tr');
          row.append(node('td', lines[i]), node('td', lines[i + 1]), node('td', lines[i + 2]));
          table.append(row);
        }
        details.append(table);
        parts.append(details);
      }
    })
    .catch(error => { status.textContent = error.message; });
}
