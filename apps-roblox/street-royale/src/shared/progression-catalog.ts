import type { CatalogItem } from "./progression";

export const catalog: CatalogItem[] = [
	{
		id: "coastal-coupe",
		name: "Coastal Coupe",
		category: "vehicle",
		description: "Balanced handling and a bright boardwalk finish.",
		price: 0,
		defaultOwned: true,
		sortOrder: 10,
	},
	{
		id: "sunset-roadster",
		name: "Sunset Roadster",
		category: "vehicle",
		description: "Open-top styling with quicker acceleration and sharp turns.",
		price: 450,
		defaultOwned: false,
		sortOrder: 20,
	},
	{
		id: "marina-gt",
		name: "Marina GT",
		category: "vehicle",
		description: "A high-speed grand tourer built for long coastal straights.",
		price: 700,
		defaultOwned: false,
		sortOrder: 30,
	},
	{
		id: "boardwalk-buggy",
		name: "Boardwalk Buggy",
		category: "vehicle",
		description: "A lively beach buggy with responsive low-speed steering.",
		price: 900,
		defaultOwned: false,
		sortOrder: 40,
	},
	{
		id: "pier-classic",
		name: "Pier Classic",
		category: "vehicle",
		description: "A cream-and-coral cruiser with steady cornering.",
		price: 1_100,
		defaultOwned: false,
		sortOrder: 50,
	},
];
