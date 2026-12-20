import { TierForm } from "../tier-form";

export default function NewPack() {
  return (
    <div className="flex flex-col gap-5">
      <h1 className="font-display text-3xl font-bold">New digital pack</h1>
      <TierForm />
    </div>
  );
}
