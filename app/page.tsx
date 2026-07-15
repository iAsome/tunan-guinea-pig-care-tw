import CarePortal from "./CarePortal";
import data from "@/data/guinea-pig-data.json";

export default function Home() {
  return <CarePortal data={data} />;
}
