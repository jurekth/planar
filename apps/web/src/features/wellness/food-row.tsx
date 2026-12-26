import { IconButton } from "@newfront/ui/components/button";
import { CheckIcon, PlusIcon } from "@newfront/ui/components/icons";
import { energyText } from "@newfront/data/foods";
import type { NutrientAmounts } from "@newfront/domain";

/** Something to eat with its energy: the row opens it and the plus adds it at once. */
export function FoodRow({
  name,
  detail,
  amounts,
  added,
  pending,
  onOpen,
  onAdd,
}: {
  name: string;
  detail: string;
  amounts: NutrientAmounts;
  /** It was just added, which the button confirms. */
  added: boolean;
  pending: boolean;
  onOpen: () => void;
  onAdd: () => void;
}) {
  return (
    <li>
      <button type="button" onClick={onOpen}>
        <span>
          <strong>{name}</strong>
          <small>{detail}</small>
        </span>
        <span>
          {energyText(amounts)}
          <small> kcal</small>
        </span>
      </button>
      <IconButton
        label={"Add " + name}
        className="food-add"
        data-added={added}
        disabled={pending}
        onClick={onAdd}
      >
        {added ? <CheckIcon /> : <PlusIcon />}
      </IconButton>
    </li>
  );
}
