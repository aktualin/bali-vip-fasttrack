export const serviceLinks = [
  { href: "/cari/airport-service#fast-track", label: "Fast Track" },
  { href: "/cari/airport-service#meet-greet", label: "Meet & Greet" },
  { href: "/cari/airport-service#lounge", label: "Lounge" },
];

const arrival = (vip: boolean) => ({
  slug: vip ? "fast-track-arrival-dps" : "meet-greet-arrival-dps",
  label: "Arrival",
  photo: vip ? "flight" : "bali",
  name: vip ? "Bali Arrival Express" : "Bali Easy Arrival",
  steps: [
    vip
      ? "Look for your name on a sign at the end of the aerobridge or in the arrivals hall."
      : "Meet your assistant at the end of the aerobridge.",
    "Your assistant will guide you to the Visa on Arrival counter if needed.",
    vip
      ? "Use the VIP immigration lane, subject to airport and immigration rules."
      : "Use the regular immigration counters. Your assistant will wait near baggage claim.",
    "Get help collecting your bags, then walk with your assistant to meet your driver or representative at the terminal exit.",
  ],
  note: "Contact us immediately if you cannot find your assistant. No refunds apply for arrival no-shows.",
  excluded:
    "Visa and government fees, porter services, extra baggage handling and transport.",
});

function departure(vip: boolean, lounge = false) {
  return {
    slug: lounge
      ? "meet-greet-lounge-departure-dps"
      : vip
        ? "fast-track-departure-dps"
        : "meet-greet-departure-dps",
    photo: lounge ? "lounge" : vip ? "departure" : "terminal",
    label: lounge ? "Departure + Lounge" : "Departure",
    name: lounge
      ? "Bali Lounge Departure"
      : vip
        ? "Bali VIP Departure"
        : "Bali Easy Departure",
    steps: [
      "Meet your assistant at the agreed departure pick-up zone with your passport, ticket and travel documents.",
      "Walk together to your airline counter and use the regular check-in line.",
      vip
        ? "Follow your assistant to the VIP immigration lane, subject to airport and immigration rules."
        : "Your assistant will guide you through regular immigration.",
      lounge
        ? "Your assistant will escort you to the designated lounge, then arrange to meet you again near your boarding gate."
        : "Your assistant will escort you to your boarding gate.",
    ],
    note: vip
      ? "Follow your airline’s recommended arrival time. Contact us immediately if you cannot find your assistant."
      : "Service starts when check-in opens. Plan for opening 3 hours and closing 40 minutes before departure. Confirm times with your airline." +
        (lounge
          ? " Confirm the assigned lounge and access time before booking."
          : ""),
    excluded:
      (lounge
        ? "VIP immigration and additional premium lounge facilities. "
        : "Lounge access. ") +
      "Tickets, airline fees, excess baggage, porter services and personal expenses.",
  };
}

function lounge(concordia: boolean) {
  return {
    slug: concordia ? "concordia-lounge-dps" : "tujuwan-lounge-dps",
    photo: concordia ? "lounge" : "wing",
    label: concordia ? "Concordia" : "Tujuwan",
    name: concordia ? "Concordia Lounge" : "Tujuwan Lounge",
    steps: [
      "International departures only. Check in and obtain your boarding pass before passing through immigration.",
      concordia
        ? "Find the lounge on level 4 opposite the escalator after immigration. Open from 05:00 to 02:00 the next day, with about 60 seats."
        : "The lounge is after immigration. Confirm availability and opening hours with reservations.",
      "Enjoy up to 3 hours with a buffet, signature dishes, Wi-Fi, showers, toilets, air conditioning and flight information screens.",
      concordia
        ? "Non-alcoholic drinks are available at the bar."
        : "Bar access is included. Ask the team about drink options.",
    ],
    note: "Lounge bookings cannot be cancelled or refunded. Check your flight and date before confirming.",
    excluded:
      "Check-in, departure assistance, VIP immigration, transport and personal expenses." +
      (concordia ? " Alcoholic beverages are excluded." : ""),
  };
}

export const services = [
  {
    ...serviceLinks[0],
    type: "FAST_TRACK" as const,
    photo: "departure",
    tag: "VIP immigration",
    description:
      "A personal escort and access to the VIP immigration lane on arrival or departure.",
    options: [arrival(true), departure(true)],
  },
  {
    ...serviceLinks[1],
    type: "MEET_GREET" as const,
    photo: "terminal",
    tag: "Regular immigration",
    description:
      "A friendly guide from the aerobridge to your driver or from check-in to your gate.",
    options: [arrival(false), departure(false), departure(false, true)],
  },
  {
    ...serviceLinks[2],
    type: "LOUNGE" as const,
    photo: "lounge",
    tag: "International departures",
    description:
      "Enjoy a buffet, a shower and up to three hours to unwind before your flight.",
    options: [lounge(true), lounge(false)],
  },
];

export const baliAirport = {
  code: "DPS",
  name: "I Gusti Ngurah Rai International Airport",
  city: "Bali",
};

export const packages = services.flatMap((service) =>
  service.options.map((option) => ({
    service,
    option,
    title:
      service.label === "Lounge"
        ? option.name
        : service.label + " " + option.label,
  })),
);

export type Package = (typeof packages)[number];

export function searchPackages(query: string) {
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((term) => term && term !== "in" && term !== "and");
  return packages.filter(({ service, option, title }) => {
    const direction = option.label === "Arrival" ? "arrival" : "departure";
    const keywords = [
      title,
      option.name,
      direction,
      service.label === "Fast Track" ? "VIP" : "",
      baliAirport.city,
      baliAirport.name,
      baliAirport.code,
      "Denpasar Indonesia",
    ]
      .join(" ")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    return terms.every((term) => keywords.includes(term));
  });
}
