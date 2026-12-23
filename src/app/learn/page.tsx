import { Placeholder } from "@/components/Placeholder";
import { strings } from "@/lib/strings";

export const metadata = { title: strings.learn.title };

export default function LearnPage() {
  return (
    <Placeholder
      title={strings.learn.title}
      text={strings.learn.placeholder}
    />
  );
}
