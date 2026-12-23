import { Placeholder } from "@/components/Placeholder";
import { strings } from "@/lib/strings";

export const metadata = { title: strings.importGames.title };

export default function ImportPage() {
  return (
    <Placeholder
      title={strings.importGames.title}
      text={strings.importGames.placeholder}
    />
  );
}
