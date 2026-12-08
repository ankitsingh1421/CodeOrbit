import Image from "next/image";

export function SpaceCharacters() {
  return (
    <div className="space-characters" aria-hidden="true">
      <div className="space-character space-character-astronaut">
        <span className="space-character-stars" />
        <Image
          className="space-astronaut"
          src="/astronaut_cat.png"
          alt=""
          width={883}
          height={1204}
        />
      </div>
      <div className="space-character space-character-alien">
        <span className="space-character-stars" />
        <Image className="space-alien" src="/alien.png" alt="" width={993} height={1035} />
      </div>
    </div>
  );
}
