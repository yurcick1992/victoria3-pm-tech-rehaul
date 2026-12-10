// THE AUTOMATION AND TRANSPORT METHODS — one definition for the build (emit_automation_inputs.mjs) and the reader
// (testbed/ledger/automation_by_type.mjs), 2026-12-10, the automation rework (ROADMAP "The 1.2 work order" item 5).
// A LABOUR-SAVING method = a method outside its building's main group whose own employment sums below zero and that takes goods: TRANSPORT
// when it takes transportation, AUTOMATION otherwise (iron-only fences included: the user, 2026-12-10, "that includes iron for fences").
// ⚠ NOT AUTOMATION: a method that makes MORE of a good — irrigation in every form (the user, 2026-12-10: "advanced irrigation on plantations
// is NOT automation. Transportation on them is though"), the sugar presses and the tobacco rollers (process steps: more output, and they pay
// on every level at vanilla's inputs). Irrigation is a main method that adds workers, so no rule below reaches it; isLabourSaving refuses it by name too.
// A negative OUTPUT on such a method is an input (the coal a colliery's donkey engine burns). The urban centre's lighting and public
// transport are out: lighting is ruled on its own (BALANCE_FRAMEWORK §10.139) and trams and motor carriages MAKE transportation.
export const FAMILY = [   // the automation TYPE a method belongs to; first match wins
  [/^pm_tools(_building|$)/, 'farm tools'], [/^pm_steam_threshers/, 'steam threshers'], [/^pm_tractors/, 'steam tractors'], [/^pm_compression_ignition_tractors/, 'diesel tractors'],
  [/^pm_barbed_wire_fences/, 'barbed wire fences'], [/^pm_electric_fencing/, 'electric fencing'],
  [/^pm_refrigerated_storage/, 'refrigerated storage'], [/^pm_refrigerated_rail_cars/, 'refrigerated rail cars'], [/^pm_flash_freezing/, 'flash freezing'],
  [/^pm_steam_donkey/, 'steam donkey'], [/^pm_chainsaws/, 'chainsaws'],
  [/^pm_rail_transport|^pm_steam_rail_transport/, 'rail transport'], [/^pm_log_carts/, 'log carts'], [/^pm_tanker_cars/, 'tanker cars'],
  [/^pm_watertube_boiler/, 'water-tube boiler'], [/^pm_rotary_valve_engine/, 'rotary valve engine'], [/^pm_assembly_lines/, 'assembly lines'],
  [/^pm_automated_bakery/, 'automated bakery'], [/^pm_mechanized_looms/, 'mechanized looms'], [/^pm_automatic_power_looms/, 'automatic power looms'], [/^pm_automatic_bottle_blowers/, 'automatic bottle blowers'],
];
export const familyOf = k => { const f = FAMILY.find(([re]) => re.test(k)); if (!f) throw new Error(`lib_automation_methods: ${k} belongs to no automation type — add it to FAMILY`); return f[1]; };
/** buildings whose labour-saving methods are not automation lines of this rework */
export const LEFT_OUT = /^building_(urban_center|government|manor_house|subsistence)/;
/** k = the method's key; head = its employment sum; gin = its goods inputs; burn = its negative outputs; gout = its positive outputs ({good: quantity}) */
export const isLabourSaving = ({ k, head, gin = {}, burn = {}, gout = {} }) => {
  if (!k) throw new Error('isLabourSaving needs the method key');
  const yes = head < 0 && !Object.values(gout).some(v => v > 0) && (Object.keys(gin).length > 0 || Object.keys(burn).length > 0);
  if (yes && /irrigation/.test(k)) throw new Error(`lib_automation_methods: ${k} reads as labour-saving, but irrigation is never automation`);
  return yes;
};
export const kindOf = ({ gin = {} }) => gin.transportation > 0 ? 'transport' : 'automation';
