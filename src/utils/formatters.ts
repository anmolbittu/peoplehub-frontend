/**
 * Compatibility file.
 *
 * Some older Iiiqbets/PeopleHub files may import:
 *
 * ../utils/formatters
 *
 * Newer files import:
 *
 * ../utils/format
 *
 * Re-export everything so both imports continue working.
 */

export {
  shortDate,
  dateTime,
  monthYear,
  money,
  numberFormat,
  percentage,
  textOrDash,
} from "./format";
