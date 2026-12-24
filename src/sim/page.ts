// Page-wide content: the pattern table, design principles and sources. Ported verbatim from v1 content.js.
// The pattern table at the foot of the page
export const PATTERNS: string[][] = [
  ['The display lied or was silent', 'A light showed the command, not the valve', 'Rod margin was not on the panel', 'A revived gauge read "covered"', 'Thermocouples missed the hot spot', 'Nothing warned how close 20 inches was'],
  ['The safety action did harm', 'Shutting pumps off dried the core', 'Shutdown rods added power', 'Valves closed the last cooling path', 'Cooling air fed the fire', 'Routine reassembly needed the dangerous lift'],
  ['Someone already knew', 'Davis-Besse, 18 months earlier', 'Ignalina, 1983', 'Tsunami estimate, 2008', 'Staff warnings about hotter running', 'Rods sticking for weeks'],
  ['One cause beat several layers', 'A stuck valve plus a false reading', 'Low power weakened every safeguard', 'One wave took all the power', 'Air was coolant and oxidizer', 'One rod held the whole margin'],
  ['Pressure to carry on', 'Protecting pumps and pressurizer', 'A delayed test and a waiting grid', 'Reluctance to act on a costly estimate', 'Deadlines for bomb material', 'A crew restarting after the holidays'],
];
export const PRINCIPLES: [string, string][] = [
  ['Report reality', 'Measure the outcome. Mark what is unknown as unknown, not as fine.'],
  ['Test the brake in the worst state', 'Emergency actions get used when everything else is already wrong.'],
  ['Make backups fail for different reasons', 'Separate them by place, power source and method.'],
  ['Remove the fatal slip', 'If a tired person can do it by accident, change the machine before the manual.'],
  ['Move bad news quickly', 'In all five cases the hazard had shown itself before. Reward the person who reports it.'],
  ['Look past "operator error"', 'Ask why the action made sense at the time. That is where the design work is.'],
];
export const SOURCES: [string, string][] = [
  ['US NRC, Three Mile Island backgrounder', 'https://www.nrc.gov/reading-rm/doc-collections/fact-sheets/3mile-isle.html'],
  ['World Nuclear Association, Three Mile Island', 'https://world-nuclear.org/information-library/safety-and-security/safety-of-plants/three-mile-island-accident'],
  ['IAEA, INSAG-7 on Chernobyl', 'https://pub.iaea.org/MTCD/publications/PDF/Pub913e_web.pdf'],
  ['World Nuclear Association, Chernobyl sequence of events', 'https://world-nuclear.org/information-library/appendices/chernobyl-accident-appendix-1-sequence-of-events'],
  ['World Nuclear Association, RBMK reactors', 'https://world-nuclear.org/information-library/appendices/rbmk-reactors'],
  ['US National Academies, Fukushima lessons learned', 'https://www.nationalacademies.org/read/18294/chapter/14'],
  ['Wikipedia, Fukushima timeline', 'https://en.wikipedia.org/wiki/Timeline_of_the_Fukushima_nuclear_accidents'],
  ['Wikipedia, Windscale fire', 'https://en.wikipedia.org/wiki/Windscale_fire'],
  ['Wikipedia, SL-1', 'https://en.wikipedia.org/wiki/SL-1'],
  ['What is Nuclear, the SL-1 disaster', 'https://whatisnuclear.com/safety-minutes/sl1-disaster.html'],
];
