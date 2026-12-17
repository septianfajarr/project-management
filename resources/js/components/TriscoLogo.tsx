type TriscoLogoProps = {
    className?: string;
};

export default function TriscoLogo({ className = '' }: TriscoLogoProps) {
    return (
        <img
            src="/images/trisco/trisco-logo-horizontal.png"
            alt="TRISCO, Tailored Apparel Manufacturing"
            width={1600}
            height={567}
            fetchPriority="high"
            className={className}
        />
    );
}
