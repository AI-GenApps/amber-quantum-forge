const OSM = "https://www.openstreetmap.org/copyright";
const ODBL = "https://opendatacommons.org/licenses/odbl/";

/** The short credit that stays on the title and pause screens. */
export function MapCredit() {
  return (
    <a class="map-credit" href={OSM} target="_blank" rel="noreferrer">
      © OpenStreetMap contributors
    </a>
  );
}

export function Credits({ mapUrl }: { mapUrl: string }) {
  return (
    <div class="credits">
      <p>
        Map data ©{" "}
        <a href={OSM} target="_blank" rel="noreferrer">
          OpenStreetMap
        </a>{" "}
        contributors, available under the{" "}
        <a href={ODBL} target="_blank" rel="noreferrer">
          Open Database License
        </a>
        . openstreetmap.org/copyright
      </p>
      <p>
        Building footprints and heights: Building Footprints, NYC Open Data, City of New York,
        Office of Technology and Innovation. Changed for this game. The City makes no promise about
        its accuracy and does not endorse this game.
      </p>
      <p>
        The{" "}
        <a href={mapUrl} target="_blank" rel="noreferrer">
          map file
        </a>{" "}
        made from this data is available under the Open Database License.
      </p>
      <p>
        Made with Babylon.js (Apache 2.0), Rapier (Apache 2.0) and Preact (MIT).{" "}
        <a href="/third-party-licences.txt" target="_blank" rel="noreferrer">
          Licence texts
        </a>
      </p>
    </div>
  );
}
