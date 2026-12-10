// Plan Appendix C. Exact spellings.
const list = (s: string) => s.split(",");
export const DISTRICTS_BY_DIVISION: Record<string, string[]> = {
  Dhaka: list("Dhaka,Faridpur,Gazipur,Gopalganj,Kishoreganj,Madaripur,Manikganj,Munshiganj,Narayanganj,Narsingdi,Rajbari,Shariatpur,Tangail"),
  Chattogram: list("Bandarban,Brahmanbaria,Chandpur,Chattogram,Cox's Bazar,Cumilla,Feni,Khagrachhari,Lakshmipur,Noakhali,Rangamati"),
  Rajshahi: list("Bogura,Chapainawabganj,Joypurhat,Naogaon,Natore,Pabna,Rajshahi,Sirajganj"),
  Khulna: list("Bagerhat,Chuadanga,Jashore,Jhenaidah,Khulna,Kushtia,Magura,Meherpur,Narail,Satkhira"),
  Barishal: list("Barguna,Barishal,Bhola,Jhalokati,Patuakhali,Pirojpur"),
  Sylhet: list("Habiganj,Moulvibazar,Sunamganj,Sylhet"),
  Rangpur: list("Dinajpur,Gaibandha,Kurigram,Lalmonirhat,Nilphamari,Panchagarh,Rangpur,Thakurgaon"),
  Mymensingh: list("Jamalpur,Mymensingh,Netrokona,Sherpur"),
};
export const DIVISIONS = Object.keys(DISTRICTS_BY_DIVISION);
export const DR_DIVISIONS = DIVISIONS.filter((d) => d !== "Dhaka");
export const divisionOfDistrict = (d: string) => DIVISIONS.find((v) => DISTRICTS_BY_DIVISION[v]!.includes(d)) ?? null;
export const isDhakaDivisionDistrict = (d: string) => divisionOfDistrict(d) === "Dhaka";
