type TriscoLogoProps = {
    className?: string;
};

export default function TriscoLogo({ className = '' }: TriscoLogoProps) {
    return (
        <img
            src="/images/trisco/trisco-emblem.png"
            alt="TRISCO"
            width={121}
            height={155}
            fetchPriority="high"
            className={className}
        />
    );
}
