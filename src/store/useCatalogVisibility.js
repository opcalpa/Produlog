import { create } from 'zustand';

// Vad visas-handlingarna (dölj kolumn/produkt) som editorn erbjuder ytan
// (kort `insp-what-then-how`). CatalogPage fyller den medan editorn är öppen;
// delningsvyn och PDF:en fyller den aldrig, så där finns ingen meny.
// Skrivvägarna är CatalogPages egna (kolumnurvalet, productFilter.excluded).
const useCatalogVisibility = create(() => ({ v: null }));
export default useCatalogVisibility;
